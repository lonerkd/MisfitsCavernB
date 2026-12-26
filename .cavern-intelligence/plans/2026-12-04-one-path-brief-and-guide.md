# One path: the Brief and the Guide as a single workflow (2026-12-04)

> **Canon (2026-12-26):** this plan is a design record. What is decided, what comes next and in what order live in [CANON.md](../CANON.md); where they disagree, the canon wins.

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

## How it should feel (owner, 2026-12-04: "manual stuff needs to be achieved during the process of building a project, not a screen of questions, like a Duolingo that builds with you")

The path is not a form and not a checklist you tick afterwards. It is **one small thing at a time, done where the work is**, with the project growing as each one lands:

- **One step on screen: the Next card.** The hub, the island and the editor show the one current step with one action. Finishing it (or answering it) moves the card to the next; a session is three to five of these, then a stop with the progress shown, not a wall.
- **Questions arrive when they matter, one at a time.** The Brief's twenty questions stop being a screen. Each is asked at the moment its answer changes something you can see: the first night exterior in the script asks "will you shoot nights?" and the answer adds the roles and breakdown categories right then; a logline saved asks genre and tone; a cast list asks who is on camera. The rules that exist (`ask_when`, `implies`, `detect`) gain event triggers (`ask_after`: a script saved, a scene added, a role cast), and an answer is one tap, applied immediately, undoable.
- **A manual step is done by doing it in the tool.** "Hold a table read" opens the read and finishing it completes the step (slice 1 reads the data); a step with no data to read is an inline "I did this" on the Next card, not a trip to a panel. Learning steps are a card you read in place.
- **Feedback is immediate and small.** The progress ring moves, the project visibly fills in (roles appear, the breakdown gains categories, the cavern's rooms turn), the streak and earned badges that already exist (`lib/writing`, the Earned row) mark it. Never guilt, as in the notification plan.
- **The panels become a map.** Phase, Brief and Guide collapse to one Path map you can open to see everything and jump anywhere; the default view is the Next card.

## Slices, in order

1. **Steps that prove themselves.** Extend `phase_signals` with the facts the manual steps need (script pages, brief answered, table read ran, pitch deck exists, version approved, consents signed, media on set, permits cleared) and give each a data rule in `steps.ts`. A migration, solo; engine tests per rule; `phase_signals` is the one place a signal is computed.
2. **Project-level ticks.** `guide_progress` for steps with no data, shared across the project.
3. **The Next card and questions in context.** One step at a time on the hub, island and editor; the Brief's questions move out of the panel into event-triggered, one-tap cards (`ask_after`); the Brief and Guide panels become one Path map; the brain's Next up reads the path. **Built 2026-12-12:** the Brief and Guide as one Path panel on the project page (`components/path/PathPanel.tsx`); left: the island and editor card, questions in context (`ask_after`).
4. **Production day.** The shoot-day path from the call sheet, wrap and hours. **Built 2026-12-06:** `lib/studio/day-path.ts` and the card on On set (`DayPath`); the Guide's `crew-call`, `crew-hours` and `backup` steps read the day's data (2026-12-06; since 2026-12-19 the day that matters now, not the project's history: the next day's sheet at its current version, the hours and cards of the last day shot, `lib/guides/shoot-day-facts.ts`), and a shoot day dated today leads the Path (2026-12-12, `useDayPath`).
5. **Support.** Each step's help (why, how, what to watch) stays at the depth the person chose; add the hint's place link and a short "why this now" from the dependency it unblocks.

## Not decided here

Whether a step with data ever becomes tickable by hand as an override (proposed: no, to keep the path honest). Which of the Brief's questions are setup and which are tracking (an audit of `lib/brief` questions first).
