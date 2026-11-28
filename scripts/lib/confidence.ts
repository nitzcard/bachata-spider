// Turns one Gemini analysis of a Source Video into Clips with a Confidence.
// PoC: one Gemini run per video (free tier), so Confidence = self-rating, discounted for Moves outside
// the Move list, capped below the threshold for unknown Move names, and capped low when a hard check fails.

import type { Clip } from "../../src/types.ts";
import type { VideoAnalysis } from "./gemini.ts";
import type { SourceVideo } from "./youtube.ts";

export const PUBLISH_THRESHOLD = 0.8;
const HARD_FAIL_CAP = 0.3;

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

export function toClips(
  video: SourceVideo,
  analysis: VideoAnalysis,
  canonicalMoves: Map<string, string>, // lowercased name or alias -> canonical name
  addedAt: string,
): Clip[] {
  const canonicalNames = new Set(canonicalMoves.values());
  const text = `${video.title} ${video.description} ${video.tags.join(" ")}`.toLowerCase();
  // A clip running past the end of the video means the model is guessing timestamps; distrust the whole video.
  const timestampsPlausible = analysis.clips.every((c) => c.endSec <= video.durationSec + 1);

  return analysis.clips.map((clip) => {
    const moves = clip.moves.map((m) => canonicalMoves.get(norm(m)) ?? norm(m));
    const newMoves = moves.filter((m) => !canonicalNames.has(m));
    const coverage = moves.length ? 1 - newMoves.length / moves.length : 0;
    const length = clip.endSec - clip.startSec;

    const hardFails = [
      !video.embeddable && "not embeddable",
      !video.isPublic && "not public",
      !/bachata|bachazouk/.test(text) && "title/description don't mention bachata",
      !analysis.isBachataMove && "not a bachata move video",
      !timestampsPlausible && "timestamps past the end of the video",
      (clip.startSec < 0 || length < 3 || length > 60) && `implausible length (${length}s)`,
      !moves.length && "no moves",
    ].filter((x): x is string => Boolean(x));

    let confidence = moves.length ? clip.selfConfidence * (0.7 + 0.3 * coverage) : 0;
    const reasons = [...hardFails];
    // With no human review, a Move name that isn't on the Move list can never auto-publish.
    if (newMoves.length) {
      confidence = Math.min(confidence, PUBLISH_THRESHOLD - 0.01);
      reasons.push(`Moves not on the Move list: ${newMoves.join(", ")}`);
    }
    if (hardFails.length) confidence = Math.min(confidence, HARD_FAIL_CAP);
    confidence = Math.round(confidence * 100) / 100;
    if (confidence < PUBLISH_THRESHOLD && !reasons.length)
      reasons.push(`self-rated ${clip.selfConfidence}`);

    return {
      id: `${video.id}-${clip.startSec}`,
      videoId: video.id,
      startSec: clip.startSec,
      endSec: clip.endSec,
      moves,
      comboName: clip.comboName,
      style: clip.style,
      level: clip.level,
      confidence,
      status: confidence >= PUBLISH_THRESHOLD ? "published" : "discarded",
      reasons: confidence >= PUBLISH_THRESHOLD ? [] : reasons,
      creator: { channelId: video.channelId, title: video.channelTitle },
      videoTitle: video.title,
      addedAt,
    };
  });
}
