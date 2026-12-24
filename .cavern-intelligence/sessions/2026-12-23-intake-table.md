# 2026-12-23: intake, the stored table (BACKLOG 3.87)

Migration `20261223130000_intake_items`: one item per person, project and intake key; private to that person; view, add and remove only, on a project they can open. `raw` is capped at 20000 characters (a new choice). Persona test `tests/integration/intake-items.test.ts`.

**Not applied** to production, staging or a local database, by instruction: the fingerprint and types were written by hand and checked by CI's `database` job. Apply it, then run the drift check.

**Verified:** see the PR's Verified line.
