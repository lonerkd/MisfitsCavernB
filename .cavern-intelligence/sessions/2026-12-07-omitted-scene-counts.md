# 2026-12-07 — omitted scenes out of the counts (migration 20261207000900)

`project_progress` (scenes, scenes_wrapped, scenes_read) and `project_state` (graph.scenes) now skip `scenes.omitted`, so a scene cut
from a locked script no longer counts toward phase milestones or the Guide. Both functions are copied exactly from their last
definitions (`20261204000200`, `20261206000200`) with `and not omitted` added; SECURITY INVOKER, grants unchanged.
**To apply:** the exact file to production, then staging, then dispatch `production-drift.yml`.
`supabase/schema.fingerprint` was updated by hand (no Docker here): the new bodies' md5 are computed as `fingerprint.sql` does
(`md5(pg_get_functiondef)`, SECURITY INVOKER dropped, trailing newline); the method reproduced the two old hashes exactly first.
If CI's `database` job disagrees, run `npm run db:drift -- --update` where Docker exists.
Persona test `tests/integration/omitted-scene-counts.test.ts` (owner, crew, outsider) written, **not run** (no local stack here).
