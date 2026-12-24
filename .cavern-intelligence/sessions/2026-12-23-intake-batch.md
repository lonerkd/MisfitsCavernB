# 2026-12-23: intake, batch dedupe (BACKLOG 3.87)

`dedupeIntake(raws, known)` in `lib/intake/dedupe.ts` splits a batch into new items and repeats by `intakeKey`: order kept, the first occurrence's raw is the item, empties dropped. No schema, not yet called by the app.

**Verified:** see the PR's Verified line.
