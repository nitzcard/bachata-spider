// Prune job: remove Clips whose Source Video is gone, private, or no longer embeddable.
// Costs 1 YouTube quota unit per 50 videos.

import { existsSync } from "node:fs";
import type { Clip } from "../src/types.ts";
import { readData, writeData } from "./lib/data.ts";
import { videoDetails } from "./lib/youtube.ts";

if (existsSync(".env")) process.loadEnvFile(".env");
const key = process.env.YOUTUBE_API_KEY;
if (!key) throw new Error("Missing YOUTUBE_API_KEY");

const clips = readData<Clip[]>("clips.json");
const alive = new Set(
  (await videoDetails([...new Set(clips.map((c) => c.videoId))], key))
    .filter((v) => v.isPublic && v.embeddable)
    .map((v) => v.id),
);
const kept = clips.filter((c) => alive.has(c.videoId));
writeData("clips.json", kept);
console.log(`Removed ${clips.length - kept.length} of ${clips.length} Clips.`);
