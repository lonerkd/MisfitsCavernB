# Session - 2026-12-27: a casting call carries the character's id (BACKLOG 3.79)

`jobs.character_id` had a column (composite key with `project_id`) and no writer. The Casting board's "Post a casting call" link now adds `characterId`; the Jobs page passes it to `PostModal`, which hands it to `postJob`, which saves `character_id` beside `character_name` (only for a posting inside a project). No migration. The readers (the job card following a renamed character) are the next step.

**Verified:** typecheck and eslint clean; `components/jobs` and `CastingBoard` unit tests pass (24), including a new PostModal test that the id reaches `postJob`. No e2e update needed: the new lines are one prop passed through an existing flow that `e2e/hiring.spec.ts` already covers. Not looked at in a browser: no visible change.
