# 2026-12-04: three Guide steps now prove themselves (one path, slice 1)

The plan (`plans/2026-12-04-one-path-brief-and-guide.md`, BACKLOG 3.57) found that most Guide steps are hand ticks although the project's data already holds the proof. This is the first slice: **Hold a table read**, **Sort the paperwork** and **Secure access and consent** now complete from project data, for everyone, and a hand tick no longer counts for them.

- **Migration `20261204000200_guide_steps_prove_themselves.sql`:** `project_progress` gains `scenes_read` (scenes whose table read saved a time), `documents`, `documents_done` and `documents_open` (the paperwork list). Same function, same privileges, still SECURITY INVOKER; the diff against the live definition (`20261127000700`) is exactly those four lines. A viewer who cannot read the documents sees zero, as for every other count.
- **Rules (`lib/guides/steps.ts`):** table read done when at least 80% of the scenes have a read time; paperwork and access done when something on the list is done and nothing is still needed or pending.
- **Honest limit:** these steps can no longer be ticked by hand, so a team that does a table read without the app's read timer must use the timer once, and one that keeps paperwork outside Paperwork must list it there. That is the plan's "a step with data is not hand-tickable" call.

**Verified:** engine tests for each rule (including that a hand tick does not count, and the old "next" test that ticked paperwork by hand now supplies the signal); persona tests in `phase-signals.test.ts` (owner sees the counts, crew can read them, an outsider gets nothing) against the local stack after `db:reset`; `db:drift -- --update`; typecheck.
**Not applied by this PR:** the migration goes to production, then staging, by hand after merge, then the drift check.

**Next slices:** the pitch deck, version approval and set-backup steps need their proof located first; project-level ticks for steps no data can prove; one Path panel; the production day.
