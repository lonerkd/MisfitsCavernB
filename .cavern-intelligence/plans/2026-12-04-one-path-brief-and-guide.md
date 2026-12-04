# One path: the Brief and the Guide as a single workflow (2026-12-04)

Owner, 2026-12-04: the Brief and the Guide should be unified, and the logic behind the whole development and production workflow and its support needs major improvement.

## What is wrong (measured on `main`, 2026-12-04)

1. **Five lists answer "what next?" and none of them agrees with the others.** The Phase panel's milestones (from `phase_signals`), the Brief's "what moves it forward" (from the brief's answers), the Guide's steps (`lib/guides/steps.ts`, ticks per person), the brain's cavern and its Next up (`lib/brain`), and Readiness. Each computes its own state and words it its own way; on the hub they were four stacked panels.
2. **Most of the Guide cannot tell the work was done.** Steps that finish from project data (`milestone` or `auto`) against steps that need a hand tick: development 8 / 19, pre-production 7 / 13, production 4 / 5, post-production 4 / 6, delivery 4 / 3. The manual ones include steps whose proof is already in the database: *Answer the brief* (the answers), *Finish a full draft* (script pages against the brief's own runtime target, which the Brief already computes), *Hold a table read* (`table_read` runs), *Make a pitch deck*, *Get the concept signed off* (the approval in `lib/review/versions`), *Secure access and consent* (paperwork), *Back up every card* (media added on set), *Lock your locations* (permits), *Sort the paperwork*.
3. **Ticks are per person.** A guide step ticked by hand is stored in `guide_progress` for one viewer, so two people on one project see different states of the same fact.
4. **The Brief is a setup form that also scolds.** It shapes which roles, breakdown categories and steps appear (`implies`, `ask_when`) but is drawn as a second progress panel with its own needs.
5. **Production has almost no workflow logic.** The shoot-day steps are four auto and five manual ticks; nothing reads today's call sheet, the day's wrap state, the cards' backup, or hours (`crew-call`, `crew-hours` are ticks).

## The design

**One Path per project and person.** One ordered list of steps per phase, each with a `done` that comes from project data wherever any exists, and a hand tick only for an act no data can prove (and then a project-level tick, visible to everyone, not a per-person one). The Phase panel's milestones are the path's checkpoints, not a second list. The brain's Next up is the path's current step, and the island and Home read the same answer.

**The Brief becomes the path's setup.** Its answers decide which steps and roles appear; it is drawn as a drawer on the path ("Shaping this project: 13 of 20 answered") that expands to the form, and its "what moves it forward" items become path steps, not a separate list.

**Production gets day logic.** Read the issued call sheet, the day's wrap state, media added on the day (backup), hours logged; the path's current step on a shoot day is the day's.

## Slices, in order

1. **Steps that prove themselves.** Extend `phase_signals` with the facts the manual steps need (script pages, brief answered, table read ran, pitch deck exists, version approved, consents signed, media on set, permits cleared) and give each a data rule in `steps.ts`. A migration, solo; engine tests per rule; `phase_signals` is the one place a signal is computed.
2. **Project-level ticks.** `guide_progress` for steps with no data, shared across the project.
3. **One panel.** Merge the Brief and Guide panels into the Path with the Brief as its setup drawer; the brain's Next up reads the path.
4. **Production day.** The shoot-day path from the call sheet, wrap and hours.
5. **Support.** Each step's help (why, how, what to watch) stays at the depth the person chose; add the hint's place link and a short "why this now" from the dependency it unblocks.

## Not decided here

Whether a step with data ever becomes tickable by hand as an override (proposed: no, to keep the path honest). Which of the Brief's questions are setup and which are tracking (an audit of `lib/brief` questions first).
