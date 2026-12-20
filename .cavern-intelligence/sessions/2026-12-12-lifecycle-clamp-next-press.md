# 2026-12-12 — Lifecycle stage clamp + Next Press redesign (3.71)

Owner circled their project reading "Next press · Release · Pre-Production"
with every earlier stage ticked and the press "Deliver everything — 0 of 9".
Root cause: `stageIndexOf` was a furthest-evidence OR-chain; a portfolio
entry alone read as Release, the ladder truncated away every undone prep
milestone, and ticks were position, not completion.

## Shipped

- **Stage band = owner phase band** (`lib/os/lifecycle.ts`). Lifecycle
  subdivides the declared phase (Spark/Shaping/Writing in Development,
  Finishing in Post, Selling in Delivery) and never outruns it.
  `portfolio > 0`, festival submissions, a lone finish-asset step, seeded
  pipeline rows and a slipped shoot date are track evidence (and
  `suggestPhase`'s banner), never a stage. Finishing now needs the master
  path moving (locked cut, pipeline step done, or a stage-kind finish step),
  not any asset step.
- **Earned-only ticks + fractions + behind-you.** A stage/spine word ticks
  only when its milestones are all done/notFor; a past-but-open band shows
  its fraction (Write 3/5) in the same language as the phase rail. Undone
  milestones from earlier stages are named once ("Still open behind you:
  Outline three beats · Gather five references") instead of truncated away.
  Evidence receipts lead with the stage-defining fact.
- **`pitch_boards` source fix** (`lib/supabase/progress.ts`): a pitch board
  is a portfolio row carrying pages (`portfolio_blocks`); a plain portfolio
  entry or credit linked to the project earns no pitch rung.
- **Next Press card redesign** (`components/progress/NextPress.tsx`): one
  stage word in the eyebrow (phase label only when the format renames it),
  the five-word sidebar spine (Write/Prep/Shoot/Post/Release) with sub-state
  and fraction, the press count as one chip beside the label instead of a
  stacked summary line, Then + behind-you on one quiet line, tracks as a
  labelled grid, content above the panel glow so the Open cue cannot clip,
  and `scroll-margin-bottom` clearing the island (`--mc-chrome-room`).
- **STATE**: migration `20261212110000` applied to production then staging
  and verified 2026-12-12; Run D D2–D7 shipped, main `8c214d2`.

Regression fixture: Pre-production shape (pre-production, logline, 1 script,
184 scenes, 1 reference, 0/77 cast, 19 budget lines, breakdown, deliverables
0/9, portfolio 1) reads Prep, next press "Bring in your crew", Writing open
3/5, behind-you beats + references — pinned in `lib/os/lifecycle.test.ts`
and `components/progress/NextPress.test.tsx`, plus a status × signals
invariant sweep (band always equals the owner phase band; a tick is always
earned).

## Left

- §6.4 surface merge: PhasePanel ring/rail into the spine row, sidebar
  stage marker/fraction, Earned badges demoted, one-Next-slot arbitration
  finished (brain as "also open"). Filed in backlog 3.71.
- Owner feel-check of the redesigned card on hub + Studio Overview, phone
  and desktop. Not looked at in a browser in this run; component tests pin
  the words, states and fractions.
