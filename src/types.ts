// Shared by the app and the scripts (type-only, so Node can import it directly).

export type Style = "dominican" | "sensual" | "zouk-influenced";
export type Level = "beginner" | "intermediate" | "advanced";
export type ClipStatus = "published" | "discarded";

/** A time range in one YouTube Source Video showing one Combo. See GLOSSARY.md. */
export type Clip = {
  id: string; // `${videoId}-${startSec}`
  videoId: string;
  startSec: number;
  endSec: number;
  moves: string[]; // the Combo, in order
  comboName: string | null;
  style: Style;
  level: Level;
  confidence: number;
  status: ClipStatus;
  /** Why it was discarded, for the Curator. Empty when published automatically. */
  reasons: string[];
  creator: { channelId: string; title: string };
  videoTitle: string;
  addedAt: string; // ISO date
};
