// Minimal YouTube Data API v3 client for Discovery.
// Quota: search.list = 100 units, videos.list / channels.list / playlistItems.list = 1 unit.

const API = "https://www.googleapis.com/youtube/v3";

export type SourceVideo = {
  id: string;
  title: string;
  description: string;
  tags: string[];
  channelId: string;
  channelTitle: string;
  publishedAt: string;
  durationSec: number;
  embeddable: boolean;
  isPublic: boolean;
};

async function get<T>(path: string, params: Record<string, string>, key: string): Promise<T> {
  const url = new URL(`${API}/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set("key", key);
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url);
    if (res.ok) return (await res.json()) as T;
    const body = await res.text();
    if (res.status < 500 || attempt >= 4) throw new Error(`YouTube ${path} ${res.status}: ${body}`);
    console.warn(`  … YouTube ${res.status}, retrying`);
    await new Promise((r) => setTimeout(r, 5000 * (attempt + 1)));
  }
}

/** ISO-8601 duration ("PT1M5S") to seconds. */
export function parseDuration(iso: string): number {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso);
  if (!m) return Number.NaN;
  const [, d, h, min, s] = m.map((x) => Number(x ?? 0));
  return d * 86400 + h * 3600 + min * 60 + s;
}

/** Video IDs for a search query. Costs 100 units. */
export async function searchVideoIds(
  query: string,
  key: string,
  maxResults = 50,
): Promise<string[]> {
  const data = await get<{ items: { id: { videoId?: string } }[] }>(
    "search",
    {
      part: "id",
      type: "video",
      q: query,
      maxResults: String(maxResults),
      videoDuration: "short", // < 4 minutes
      videoEmbeddable: "true",
      order: "relevance",
    },
    key,
  );
  return data.items.map((i) => i.id.videoId).filter((x): x is string => Boolean(x));
}

/** Latest upload IDs of a channel by @handle. Costs 2 units. */
export async function channelUploadIds(
  handle: string,
  key: string,
  maxResults = 50,
): Promise<string[]> {
  const ch = await get<{ items?: { contentDetails: { relatedPlaylists: { uploads: string } } }[] }>(
    "channels",
    { part: "contentDetails", forHandle: handle.replace(/^@/, "") },
    key,
  );
  const uploads = ch.items?.[0]?.contentDetails.relatedPlaylists.uploads;
  if (!uploads) {
    console.warn(`  ! channel not found: ${handle}`);
    return [];
  }
  const pl = await get<{ items: { contentDetails: { videoId: string } }[] }>(
    "playlistItems",
    { part: "contentDetails", playlistId: uploads, maxResults: String(maxResults) },
    key,
  );
  return pl.items.map((i) => i.contentDetails.videoId);
}

type VideoItem = {
  id: string;
  snippet: {
    title: string;
    description: string;
    tags?: string[];
    channelId: string;
    channelTitle: string;
    publishedAt: string;
  };
  contentDetails: { duration: string };
  status: { embeddable: boolean; privacyStatus: string };
};

/** Details for up to any number of IDs, batched by 50. Costs 1 unit per batch. */
export async function videoDetails(ids: string[], key: string): Promise<SourceVideo[]> {
  const out: SourceVideo[] = [];
  for (let i = 0; i < ids.length; i += 50) {
    const batch = ids.slice(i, i + 50);
    const data = await get<{ items: VideoItem[] }>(
      "videos",
      { part: "snippet,contentDetails,status", id: batch.join(",") },
      key,
    );
    for (const v of data.items) {
      out.push({
        id: v.id,
        title: v.snippet.title,
        description: v.snippet.description,
        tags: v.snippet.tags ?? [],
        channelId: v.snippet.channelId,
        channelTitle: v.snippet.channelTitle,
        publishedAt: v.snippet.publishedAt,
        durationSec: parseDuration(v.contentDetails.duration),
        embeddable: v.status.embeddable,
        isPublic: v.status.privacyStatus === "public",
      });
    }
  }
  return out;
}
