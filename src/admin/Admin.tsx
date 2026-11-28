import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { Clip } from "@/types";
import { loadClips, recentRuns, saveClips, startJob, type Job, type Run } from "./github";

const TOKEN_KEY = "bachata-spider:github-token";
const readToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? "";
  } catch {
    return "";
  }
};

export function Admin() {
  const [token, setToken] = useState(readToken);
  if (!token) return <TokenForm onSave={setToken} />;
  return (
    <Dashboard
      token={token}
      onSignOut={() => {
        try {
          localStorage.removeItem(TOKEN_KEY);
        } catch {
          /* storage unavailable */
        }
        setToken("");
      }}
    />
  );
}

function TokenForm({ onSave }: { onSave: (t: string) => void }) {
  const [value, setValue] = useState("");
  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center gap-3 p-4">
      <h1 className="text-xl font-semibold">Curator</h1>
      <p className="text-sm text-muted-foreground">
        Paste a GitHub fine-grained token for this repo only, with Actions and Contents read &
        write. It is kept only in this browser.
      </p>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const t = value.trim();
          if (!t) return;
          try {
            localStorage.setItem(TOKEN_KEY, t);
          } catch {
            /* still works for this session */
          }
          onSave(t);
        }}
      >
        <Input
          type="password"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="github_pat_…"
        />
        <Button type="submit">Save</Button>
      </form>
    </main>
  );
}

type Filter = "published" | "discarded";

function Dashboard({ token, onSignOut }: { token: string; onSignOut: () => void }) {
  const [runs, setRuns] = useState<Run[]>([]);
  const [data, setData] = useState<{ clips: Clip[]; sha: string }>();
  const [filter, setFilter] = useState<Filter>("published");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [r, d] = await Promise.all([recentRuns(token), loadClips(token)]);
      setRuns(r);
      setData(d);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, [token]);

  useEffect(() => {
    void refresh();
    const id = setInterval(() => void refresh(), 15_000); // follow running jobs
    return () => clearInterval(id);
  }, [refresh]);

  const run = async (job: Job) => {
    setBusy(true);
    try {
      await startJob(token, job);
      setTimeout(() => void refresh(), 3000); // the run takes a moment to appear
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (clip: Clip) => {
    if (!data) return;
    const status: Clip["status"] = clip.status === "published" ? "discarded" : "published";
    const clips = data.clips.map((c): Clip =>
      c.id === clip.id
        ? { ...c, status, reasons: status === "discarded" ? ["unpublished by Curator"] : [] }
        : c,
    );
    setBusy(true);
    try {
      const sha = await saveClips(
        token,
        clips,
        data.sha,
        `${status === "published" ? "Publish" : "Unpublish"} ${clip.id}`,
      );
      setData({ clips, sha });
    } catch (e) {
      setError(`${(e as Error).message}. Reloading.`);
      void refresh();
    } finally {
      setBusy(false);
    }
  };

  const shown = (data?.clips ?? [])
    .filter((c) => c.status === filter)
    .sort((a, b) => b.addedAt.localeCompare(a.addedAt) || b.confidence - a.confidence);

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 p-4">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Curator</h1>
        <Button variant="ghost" size="sm" onClick={onSignOut}>
          Forget token
        </Button>
      </header>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <section className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => void run("discover")}>
          Run Discover
        </Button>
        <Button disabled={busy} variant="outline" onClick={() => void run("prune")}>
          Run Prune
        </Button>
      </section>

      <section className="flex flex-col gap-1 text-sm">
        {runs.map((r) => (
          <a
            key={r.id}
            href={r.html_url}
            target="_blank"
            rel="noreferrer"
            className="flex justify-between gap-2 hover:underline"
          >
            <span>{r.name}</span>
            <span className="text-muted-foreground">
              {r.conclusion ?? r.status} · {new Date(r.created_at).toLocaleString()}
            </span>
          </a>
        ))}
      </section>

      <section className="flex gap-2">
        {(["published", "discarded"] as const).map((f) => (
          <Button
            key={f}
            size="sm"
            variant={filter === f ? "default" : "outline"}
            onClick={() => setFilter(f)}
          >
            {f} ({data?.clips.filter((c) => c.status === f).length ?? "…"})
          </Button>
        ))}
      </section>

      <section className="grid gap-4">
        {shown.map((c) => (
          <ClipCard key={c.id} clip={c} busy={busy} onToggle={() => void toggle(c)} />
        ))}
      </section>
    </main>
  );
}

function ClipCard({ clip, busy, onToggle }: { clip: Clip; busy: boolean; onToggle: () => void }) {
  const [play, setPlay] = useState(false);
  return (
    <Card className="overflow-hidden pt-0">
      <div className="aspect-video bg-black">
        {play ? (
          <iframe
            className="size-full"
            src={`https://www.youtube-nocookie.com/embed/${clip.videoId}?start=${clip.startSec}&end=${clip.endSec}&autoplay=1&rel=0&playsinline=1`}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            title={clip.videoTitle}
          />
        ) : (
          <button
            className="relative size-full"
            onClick={() => setPlay(true)}
            aria-label="Play clip"
          >
            <img
              className="size-full object-cover"
              src={`https://i.ytimg.com/vi/${clip.videoId}/hqdefault.jpg`}
              alt=""
            />
            <span className="absolute inset-0 grid place-items-center text-4xl text-white">▶</span>
          </button>
        )}
      </div>
      <CardContent className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium">{clip.moves.join(" → ")}</span>
          <Badge variant={clip.confidence >= 0.8 ? "default" : "secondary"}>
            {clip.confidence.toFixed(2)}
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          {clip.style} · {clip.level} · {clip.startSec}–{clip.endSec}s · {clip.creator.title}
        </p>
        {clip.reasons.length > 0 && (
          <p className="text-sm text-destructive">{clip.reasons.join("; ")}</p>
        )}
        <div>
          <Button size="sm" variant="outline" disabled={busy} onClick={onToggle}>
            {clip.status === "published" ? "Unpublish" : "Publish anyway"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
