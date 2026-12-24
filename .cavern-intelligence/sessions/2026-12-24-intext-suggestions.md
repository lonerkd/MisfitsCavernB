# 2026-12-24: places are suggested after every heading prefix (BACKLOG 3.65)

- `suggestionsAt` only looked after `INT.` and `EXT.`; `INT./EXT.`, `EXT./INT.`, `INT/EXT` and `I/E` headings got no places.
- It now uses the same prefix pattern as the rename (`HEADING_PREFIX`, `lib/scriptos/rename.ts`), capitals only.

**Verified:** see the PR's Verified line.
