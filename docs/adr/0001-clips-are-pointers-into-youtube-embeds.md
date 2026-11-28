# Clips are time ranges played through the official YouTube embed; video is never downloaded

We never download, re-host, cut or re-encode a Source Video. A Clip is stored as a YouTube video ID plus start and end times and is played through the official YouTube IFrame player. Our code handles looping (jump back to the start time at the end) and speed (`setPlaybackRate`). YouTube's developer policies forbid downloading video or changing what it shows, and `yt-dlp`-style downloading carries real legal risk (DMCA §1201 lawsuits). The embed route is also free and needs no video storage.

## Consequences

- We can't change how the video looks: no mirroring, filters or overlays on the player.
- We can only work with Source Videos that allow embedding, and every Clip depends on its Source Video staying public. Discovery must re-check each video's status.
- Analysis has to use a model that reads a YouTube URL directly (e.g. Gemini), not frames we extracted ourselves.
- Instagram can't take part, because its embed has no control over start time, speed or looping, and its video can't be analysed without downloading.
- TikTok is excluded for the same reasons: it has no public search API and its embed has no speed control.
- We use only official APIs. Third-party scraping providers (e.g. Apify Instagram scrapers) are rejected, even on free tiers: they break the platforms' terms, and getting speed control would mean hotlinking raw video files.
