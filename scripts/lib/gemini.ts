// Gemini analysis of a public YouTube video, read directly from its URL (no download, see ADR 0001).
// One request per Source Video returns every Clip in it.

export const STYLES = ["dominican", "sensual", "zouk-influenced"] as const;
export const LEVELS = ["beginner", "intermediate", "advanced"] as const;
export type Style = (typeof STYLES)[number];
export type Level = (typeof LEVELS)[number];

export type ClipAnalysis = {
  moves: string[];
  comboName: string | null;
  style: Style;
  level: Level;
  startSec: number;
  endSec: number;
  selfConfidence: number;
};

export type VideoAnalysis = {
  isBachataMove: boolean;
  clips: ClipAnalysis[];
  notes: string;
};

export type MoveEntry = { name: string; aliases: string[] };

const clipSchema = {
  type: "OBJECT",
  properties: {
    moves: {
      type: "ARRAY",
      items: { type: "STRING" },
      description: "Moves of this combo in the order performed, using canonical names.",
    },
    comboName: {
      type: "STRING",
      nullable: true,
      description: "Name the creator gives the combo, if any.",
    },
    style: { type: "STRING", enum: [...STYLES] },
    level: { type: "STRING", enum: [...LEVELS] },
    startSec: { type: "INTEGER", description: "Second where this combo starts." },
    endSec: { type: "INTEGER", description: "Second where this combo ends." },
    selfConfidence: {
      type: "NUMBER",
      description:
        "0..1: how sure you are that the moves, their order, style and level are all correct.",
    },
  },
  required: ["moves", "comboName", "style", "level", "startSec", "endSec", "selfConfidence"],
  propertyOrdering: [
    "startSec",
    "endSec",
    "moves",
    "comboName",
    "style",
    "level",
    "selfConfidence",
  ],
};

const responseSchema = {
  type: "OBJECT",
  properties: {
    isBachataMove: {
      type: "BOOLEAN",
      description:
        "True only if the video demonstrates or teaches bachata partner moves or combos.",
    },
    clips: { type: "ARRAY", items: clipSchema },
    notes: { type: "STRING", description: "One short sentence on anything ambiguous." },
  },
  required: ["isBachataMove", "clips", "notes"],
  propertyOrdering: ["isBachataMove", "clips", "notes"],
};

export function buildPrompt(moves: MoveEntry[]): string {
  const list = moves
    .map((m) => `- ${m.name}${m.aliases.length ? ` (also called: ${m.aliases.join(", ")})` : ""}`)
    .join("\n");
  return `You are cataloguing bachata dance moves for a learning library. Learners will replay each clip slowly to copy it.

Split the video into clips. Each clip is ONE combo: a short chain of moves (typically 2-6 moves, roughly 5-30 seconds) that starts and ends in a neutral position (basic step or closed hold).

Rules:
- isBachataMove=false (and clips=[]) for anything without clear bachata partner moves: talking, music-only, other dances.
- Performances and full-song workshop demos DO count: split them into their combos.
- Skip intros, outros, talking, and stretches of only basic step.
- Clips must not overlap and must lie within the video. Use the most complete, clearest repetition if a combo is shown more than once.
- "moves" is the ordered chain of moves from this canonical list. Use the canonical name exactly, even if the instructor uses an alias.
- If a move is genuinely not in the list, use a short lowercase descriptive name (2-4 words). Do not invent a name for something in the list.
- Do not list the basic step between figures.
- style: "dominican" (traditional/Dominican, footwork-heavy, includes "tradicional"), "sensual" (body waves, isolations, dips; includes "moderna"), "zouk-influenced" (bachazouk, zouk head movements, lateral body work).
- level: beginner | intermediate | advanced, for a social dancer learning it.
- selfConfidence: be strict. Below 0.6 if the camera angle, speed or editing makes any move uncertain.

Canonical moves:
${list}`;
}

const GEMINI = "https://generativelanguage.googleapis.com/v1beta";

export async function analyzeVideo(
  videoId: string,
  prompt: string,
  opts: { key: string; model: string },
): Promise<VideoAnalysis> {
  const body = {
    contents: [
      {
        parts: [
          { fileData: { fileUri: `https://www.youtube.com/watch?v=${videoId}` } },
          { text: prompt },
        ],
      },
    ],
    generationConfig: { responseMimeType: "application/json", responseSchema },
  };

  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${GEMINI}/models/${opts.model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": opts.key },
      body: JSON.stringify(body),
    });
    if (res.status === 429 || res.status >= 500) {
      const text = await res.text();
      if (/per day/i.test(text)) throw new DailyQuotaError(text);
      if (attempt >= 4) throw new Error(`Gemini ${res.status} after retries: ${text}`);
      const wait = retryDelayMs(text) ?? 15_000 * (attempt + 1);
      console.warn(`  … Gemini ${res.status}, waiting ${Math.round(wait / 1000)}s`);
      await sleep(wait);
      continue;
    }
    if (!res.ok) throw new Error(`Gemini ${res.status}: ${await res.text()}`);
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    return JSON.parse(text) as VideoAnalysis;
  }
}

/** The free tier's requests-per-day limit is used up; retrying today is pointless. */
export class DailyQuotaError extends Error {}

function retryDelayMs(errorBody: string): number | undefined {
  const m = /"retryDelay":\s*"(\d+(?:\.\d+)?)s"/.exec(errorBody);
  return m ? Math.ceil(Number(m[1]) * 1000) + 1000 : undefined;
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
