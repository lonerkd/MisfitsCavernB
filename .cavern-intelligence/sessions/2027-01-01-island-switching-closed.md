# 2027-01-01 — Island switching closed (3.69)

**What:** the last buildable piece of 3.69, and the section closed.

- **Stage preset for the Loadout.** With nothing pinned, the Map offers "Pin this stage's places": the places that glow for the project's lifecycle stage (Run D D7's `stageGlow`), in the Map's own order, capped at six (`stagePreset` in `lib/island/loadouts.ts`, the button in `components/island/ToolMap.tsx`). It never shows once anything is pinned, so it can't reorder or replace a loadout someone made. Stage-weighted adjacency was already built as the stage glow.
- **Closed 3.69.** Everything else in it was built (slices 1 to 4, Runs B and C, the deck order). What is left moved: the owner's feel-checks and the role-preset call to BACKLOG §1; the 158 desk controls under 44 px to 3.73; the island showing the Path's Next card to 3.57 item (3) (the hub already shows the brain's next-ups on the island). "Act grouping if an act field lands" is conditional on a field nobody has asked for, so it was dropped, not carried.

**Verified:** `npx vitest run lib/island components/island` (new tests in `loadouts.test.ts` and `ToolMap.test.tsx`), typecheck, lint, the gate. Not looked at in a browser (owner's ruling, 2027-01-01).
