# 2026-12-23: Next press says why this step, now (BACKLOG 3.57, slice 5)

On the project page, when the guide's step headlines **Next press**, it now says why that step is next (`whyNow` in `lib/guides/engine.ts`, from the same ordering that picks it) and shows the tip when the chosen depth has one. "Open" is the step's place link; "Why it matters" stays in the whole path.

Found on the way: the Path's Next card is hidden whenever the guide has a step (`hideNextHeadline`), so in practice it only shows "every step is done". Left as is; removing or repurposing it is a 3.57 cleanup.

The plan asked for the reason "from the dependency it unblocks". Steps carry no dependency data, so the line states the ordering (phase and what is left) and claims no dependency. Adding one is a content decision.

Left in 3.57: `guide_progress.done` drop and live ticks (both need a migration), and the Next card on the island and editor (3.69/3.70 files).

**Verified:** see the PR's Verified line.
