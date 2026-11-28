# The finishing path — post stages, then deliverables, one checklist (BACKLOG 3.52)

The owner's 2026-11-22 decision (STATE 2e item 1): sound and colour passes are post stages first, then deliverables, inside one
checklist system that takes any project type from concept to final deterministically, gamified, with the toolkit and real assets.

## What changed

- **Migration `20261127000700_finishing_path.sql`** (apply to production, then staging, then the drift check): `post_items` gains
  `step_key` (kind-checked, unique per project), an asset (`asset_media_id` → the project's library, `ON DELETE SET NULL`, or an https
  `asset_url`) and `done_at` / `done_by`. `public.post_step_blockers` (SECURITY INVOKER, authenticated only: not a definer, so not on
  the allowlist) says what stands between a step and Done; `internal.post_items_path_guard` refuses Done until nothing does, refuses
  taking the file off a done step, keeps a step's key and kind, and stamps who and when. `project_progress` (same privileges, still
  invoker; body copied from `20261123000200`) counts a keyed step only while its proof holds and adds `finish`. Items without a key
  (every existing one, the demo worlds') behave exactly as before.
- **`lib/os/finish.ts`**: the steps, each format's path and names, blockers as sentences with a place to fix them, the database's
  refusal as a sentence, the step states (done, proof gone, ready, waiting, work left), the next step, whose part a step is, and the
  path's landmark badges (the writing loop's `Badge`, earned from the same data). A test keeps its `after` lists, key lists and file
  rule equal to the migration's.
- **Post › Finishing path** (`components/studio/post/FinishingPath.tsx`, replaces "Pipeline & deliverables" and `STANDARD_POST`):
  set up the format's path, tally and bar, next step with a Go, *Your part as <craft>* and *Only mine* for crew, badges, a row per step
  (state, what it waits on in one line, its own blockers with Go, attach from the library or a link, status with Done not offered until
  ready, due date, owner, who usually does it). Typed items are *Your own items*, ticked by hand.
- **Phase card**: badges under the rail; *Finish the post pipeline* and *Deliver everything* name the next step and their Go opens the
  path (`Place` gains `section`; the Studio honours `?section=pipeline`).
- Docs: `bible/05-studio.md`, `bible/03-home-today-projects.md`, `studio-and-preproduction.md` §6, `database-and-security.md`.

## Review fixes (2026-11-28)

- Setting the path up now says when hand-typed items already carry a step's name ("Sound mix"), so the person is not surprised by a second one (`lookalikes` in `lib/os/finish.ts`, a confirm in the Finishing path, unit test). The typed item stays theirs.
- The *Go* on a "lock a cut" or "notes still open" blocker opened the Post tab on whatever view it was last on (the path itself, from the path). It now opens the Cut review (`section=review`, `StudioSection`).
- The composite foreign key `(asset_media_id, project_id)` had no full leading-key index (`index-hygiene` caught it on a clean `db:reset`); added.
- The phone audit (PR heads, not required) flagged `tiny 1` on `/projects/<id>` and the first `/studio` view in both orientations: the new "Earned · n/9" label under the phase rail was 10 px, under the audit's 11 px floor. Raised to 11 px.
- Independent review (fresh agent): no security findings; `project_progress` diffed against `20261123000200`, only the intended `*_done` filters and `finish` differ. Fixed: a double click on *Set up the path* with lookalikes opened two confirms (the guard now sets `seeding` before the confirm). Recorded in BACKLOG 3.52: legacy hand-typed items still gate the milestones, the `after` rule ignores a lapsed proof, who may remove a keyed step (owner call), a racing set-up shows the raw duplicate-key message.
- Checked by reading, not changed: `project_progress` counts a keyed step through `post_step_blockers`, so a step whose prerequisite lapses (the cut unlocked) stops counting as done.

## Verified (first pass, by the agent)

- `npm run typecheck`, `npm run lint` (0 errors), `npm run test`: 475 files, 3,819 tests passed.
- Persona test `tests/integration/finishing-path.test.ts` (10 tests: owner, crew ticks and is stamped, outsider sees and changes
  nothing, anonymous cannot call the blockers) and the existing progress, phase-signals, budget-approval-cut-lock, free-project, phases,
  formats and media-library persona tests: all pass against the local stack with the migration applied.
- `e2e/finishing-path.spec.ts` passes against a dev server on the local stack. Looked at both screenshots (owner, desktop, Misfit dark):
  the path reads in order and a waiting step says only what it waits on (tightened after the first look: it listed every blocker, and
  "Yours" sat on every row for the owner); the colorist's *Only mine* shows the grade alone, *Picture locked* earned.

## Not verified

- A full `db:reset` from every migration in order (the local database is shared; the migration was applied on top and its
  fingerprint and types lines spliced in by hand, so CI's `database` job is the real check).
- The phase card's badges were not looked at in a screenshot (the spec only checks the milestone's "Next:" line); not looked at on a
  phone or in Paper.
