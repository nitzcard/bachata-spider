// The few GitHub REST calls the admin page needs, authenticated with the Curator's fine-grained token.

import type { Clip } from "@/types";

const REPO = "nitzcard/bachata-spider";
const API = `https://api.github.com/repos/${REPO}`;
const CLIPS_PATH = "data/clips.json";

async function gh<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!res.ok) throw new Error(`GitHub ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (res.status === 204 ? undefined : await res.json()) as T;
}

export type Job = "discover" | "prune";

export const startJob = (token: string, job: Job) =>
  gh<void>(token, `/actions/workflows/${job}.yml/dispatches`, {
    method: "POST",
    body: JSON.stringify({ ref: "main" }),
  });

export type Run = {
  id: number;
  name: string;
  status: string; // queued | in_progress | completed
  conclusion: string | null; // success | failure | ...
  created_at: string;
  html_url: string;
};

export const recentRuns = async (token: string) =>
  (await gh<{ workflow_runs: Run[] }>(token, "/actions/runs?per_page=6")).workflow_runs;

// UTF-8 safe base64 helpers (move names and titles contain non-ASCII).
const decode = (b64: string) =>
  new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\n/g, "")), (c) => c.charCodeAt(0)));
const encode = (text: string) => {
  let binary = "";
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary);
};

export async function loadClips(token: string): Promise<{ clips: Clip[]; sha: string }> {
  const file = await gh<{ content: string; sha: string }>(
    token,
    `/contents/${CLIPS_PATH}?ref=main`,
  );
  return { clips: JSON.parse(decode(file.content)) as Clip[], sha: file.sha };
}

/** Commits the new clips.json; returns the new file sha. Fails if someone else changed it meanwhile. */
export async function saveClips(
  token: string,
  clips: Clip[],
  sha: string,
  message: string,
): Promise<string> {
  const res = await gh<{ content: { sha: string } }>(token, `/contents/${CLIPS_PATH}`, {
    method: "PUT",
    body: JSON.stringify({
      message,
      sha,
      branch: "main",
      content: encode(JSON.stringify(clips, null, 2) + "\n"),
    }),
  });
  return res.content.sha;
}
