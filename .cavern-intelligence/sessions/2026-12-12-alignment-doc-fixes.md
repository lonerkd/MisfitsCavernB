# 2026-12-12 — Alignment leftovers that were only the docs being wrong (3.64)

Checked against the code and fixed in the docs, nothing else to build:

- 3.38 point 5 said the parser's places context was a dead field. It was removed on 2026-11-16, then 3.22b brought it back on purpose: `placeKeys` in `lib/scriptos/parser.ts` reads the project's places as heading evidence. The text now says so.
- `lib/characters/depth.ts` is a single type (`Relationship`) since #877, so it has nothing to test.
- `bible/08-public.md` now lists `/sign/[token]` (the signing link, read through `get_signing` only).
- 4.8 now says where the character warnings show: the character bible and the Studio's character insights, not the editor's Stats.
