# 2026-12-13 — The script as a search brief (engine)

Lane 2 (SOUND+SEARCH), part 2: the engine under script-driven reference
search. The wiring into Find and Sound is part 3.

## Shipped in this PR
- **`lib/references/script-brief.ts`**: a script read into a brief — each
  scene's place, time, speaking characters and mood become five queries
  (music, stills, clips, films, music videos), plus a whole-script brief
  (top mood, recurring places and people). What leaves the page is
  derived generic words only: mood, place with every character name
  stripped (even in scenes where they never speak), time, and how many
  people speak as a frame ("solo portrait", "two people"). Dialogue and
  names never become search words; the UI shows the exact query.
- **Moving-image search** (`lib/references/videos.ts`,
  `/api/references/videos`): clips, films and music videos from the
  Internet Archive's open collections with no key, or YouTube when the
  site sets the server-only `YOUTUBE_API_KEY` (documented in
  `.env.example`; a refused/empty YouTube answer falls back to the
  Archive). Rate-limited and validated like the other reference routes;
  identifiers are shape-checked before they become links.
- **Search honesty**: image search reports `unavailable` instead of
  pretending an outage found nothing (client and route).
- Privacy page and bible (platform integrations) name the new sources
  and the derived-words rule.

## Verification
Unit: brief queries per kind, name/dialogue never in a query, place and
ensemble words, Archive/YouTube query building and parsing, kept-video
notes. Targeted lint, sync-intel and bible locally; CI runs the full
typecheck/lint/test/build gate. Not verified: live Archive/YouTube
answers from production (no key set here; the Archive path is the
default and needs none).
