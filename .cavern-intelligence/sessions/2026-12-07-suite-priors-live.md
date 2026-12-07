# 2026-12-07 — the reader follows the breakdown live; slice 6 checked

- `useSuitePriors` (lib/studio/index.ts) subscribes to `breakdown_elements` and `breakdown_categories` of the project on a private channel `project:<id>:suite-priors` (covered by the existing `project:` realtime rule, no migration) and re-reads the suite's rows once, 800 ms after the last change. Before, a breakdown edited in another tab or by a crew mate reached the editor on the next focus. The bible and casting candidates still read on focus (their tables are not in the realtime publication; adding them is a migration).
- Slice 6 (content into the graph): checked that every pack's script format has a reader (`readingFormat`), so the "other packs' readers" leftover was stale; the entries say so.
- Tests: `lib/studio/suite-prior-rows.test.ts`. Not verified: two real browsers (no local stack in the cloud container).
- **Left (deep brain, S each, need real data or a migration):** the breakdown's memory across projects as a weaker prior; confirmed story time for day rollovers; plain talking-prop speech ("Beep.") merging, measured on real scripts first.
