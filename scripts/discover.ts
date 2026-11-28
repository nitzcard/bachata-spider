// Discover job: find new Source Videos from the Creators, analyse each with Gemini, append Clips to data/clips.json.
// Runs in GitHub Actions (started from /admin) or locally: `npm run discover` with keys in .env.
// Env: YOUTUBE_API_KEY, GEMINI_API_KEY, optional GEMINI_MODEL, DISCOVER_LIMIT (videos per run).

import { existsSync } from "node:fs";
import type { Clip } from "../src/types.ts";
import { toClips } from "./lib/confidence.ts";
import { readData, writeData } from "./lib/data.ts";
import { analyzeVideo, buildPrompt, DailyQuotaError, sleep, type MoveEntry } from "./lib/gemini.ts";
import { channelUploadIds, searchVideoIds, videoDetails } from "./lib/youtube.ts";

if (existsSync(".env")) process.loadEnvFile(".env");
const env = (k: string) =>
  process.env[k] ||
  (() => {
    throw new Error(`Missing ${k}`);
  })();
const YT_KEY = env("YOUTUBE_API_KEY");
const GEMINI_KEY = env("GEMINI_API_KEY");
const MODEL = process.env.GEMINI_MODEL || "gemini-3-flash-preview";
const LIMIT = Number(process.env.DISCOVER_LIMIT || 20); // free tier: 20 Gemini requests/day, 1 per video
const MAX_DURATION = 300; // phase 1: Shorts and full-song workshop demos, up to 5 min

const { moves } = readData<{ moves: MoveEntry[] }>("moves.json");
const discovery = readData<{ channels: string[]; queries: string[] }>("discovery.json");
const clips = readData<Clip[]>("clips.json");
const seen = new Set(readData<string[]>("seen.json")); // video IDs already analysed

const canonical = new Map<string, string>();
for (const m of moves) {
  canonical.set(m.name.toLowerCase(), m.name.toLowerCase());
  for (const a of m.aliases) canonical.set(a.toLowerCase(), m.name.toLowerCase());
}

// 1. Candidates: latest uploads of each Creator (+ optional searches), not seen yet.
const ids = new Set<string>();
for (const h of discovery.channels) for (const id of await channelUploadIds(h, YT_KEY)) ids.add(id);
for (const q of discovery.queries) for (const id of await searchVideoIds(q, YT_KEY)) ids.add(id);
const fresh = (
  await videoDetails(
    [...ids].filter((id) => !seen.has(id)),
    YT_KEY,
  )
)
  .filter((v) => v.embeddable && v.isPublic && v.durationSec > 0 && v.durationSec <= MAX_DURATION)
  .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
console.log(`${ids.size} uploads, ${fresh.length} new and eligible, analysing up to ${LIMIT}`);

// 2. Analyse newest first, round-robin over Creators so everyone gets coverage.
const queues = new Map<string, typeof fresh>();
for (const v of fresh) queues.set(v.channelId, [...(queues.get(v.channelId) ?? []), v]);
const batch: typeof fresh = [];
while (batch.length < LIMIT && queues.size)
  for (const [ch, q] of queues) {
    batch.push(q.shift()!);
    if (!q.length) queues.delete(ch);
    if (batch.length >= LIMIT) break;
  }

const prompt = buildPrompt(moves);
const now = new Date().toISOString();
let added = 0;
for (const v of batch) {
  console.log(`${v.id} ${v.durationSec}s ${v.channelTitle} · ${v.title.slice(0, 60)}`);
  try {
    const analysis = await analyzeVideo(v.id, prompt, { key: GEMINI_KEY, model: MODEL });
    const newClips = toClips(v, analysis, canonical, now);
    for (const c of newClips)
      console.log(
        `  ${c.status === "published" ? "✓" : "·"} ${c.confidence.toFixed(2)} ${c.moves.join(" → ")}`,
      );
    clips.push(...newClips);
    seen.add(v.id);
    added += newClips.length;
  } catch (e) {
    if (e instanceof DailyQuotaError) {
      console.warn("Daily Gemini quota used up; run again after it resets (midnight Pacific).");
      break;
    }
    console.warn(`  ! failed: ${(e as Error).message.slice(0, 200)}`);
  }
  await sleep(4000); // stay under free-tier requests/minute
}

writeData("clips.json", clips);
writeData("seen.json", [...seen]);
console.log(
  `Added ${added} Clips (${clips.filter((c) => c.addedAt === now && c.status === "published").length} published).`,
);
