import clips from "../data/clips.json";
import type { Clip } from "@/types";

// Placeholder until the visitor app (build step 4).
export function Home() {
  const published = (clips as Clip[]).filter((c) => c.status === "published");
  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center gap-2 p-4">
      <h1 className="text-2xl font-semibold">Bachata Spider</h1>
      <p className="text-muted-foreground">
        A free library of bachata moves, coming soon. {published.length} Clips so far.
      </p>
    </main>
  );
}
