# Run D D7 — one voice (2026-12-12)

Backlog 3.71, D7, closing Run D. Three arbitrations, one each:

- **One next card.** The hub's guide NextCard and lifecycle NextPress merge:
  NextCard takes the NextPress card as its fallback floor — the guide step
  wins when the guide is set up, the lifecycle press shows when it is not
  (or while it loads), and guidance off hides both, as before. The merged
  card sits above the phase panel; the second card below it is gone.
  Overview keeps NextPress alone (already one voice there).
- **Stage-weighted Map.** `stageGlow(stage)` in `lib/island/places.ts`:
  Spark/Shaping glow Write+Library, Writing glows Write, Prep the prep
  columns + Office, Shoot glows Shoot day+logs, Post/Finishing glow Post,
  Release/Selling glow Share/Pitch/Promos/Hub/Overview. ToolMap reads the
  active project's signals itself on open (a failed read = no glow;
  switching never waits), cells carry `data-stage-glow`. Homes never move.
- **Stage-weighted brain.** `rankNeeds(needs, stage)`: unblock value still
  wins outright; among equals, the stage's own domains rank first. The hub
  passes its lifecycle stage through `useProjectBrain` into `recommend`.

Verified: targeted vitest (places stage glow, brain rank stage weight,
NextPress), typecheck, eslint on changed files; e2e phases extended (never
both cards). Build and full local gate run before the PR opens.
