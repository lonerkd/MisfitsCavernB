# 2026-12-11 — Island switching: the Map (3.69 slice 1)

Owner doctrine (Dec 11, 02:10, with a photo of Production breakdown + brain strip): "the islands never really recovered since trying to put the tools in there, maybe we just add tool switching much like project switching controls instead of direct tool controls and then maybe only tool control in contextualized and proper situation and workflows." Addenda same night: the disc switch belongs in tools too, with a multi-step variant for 3+ ordered options; tools feel like data collection, not creation surfaces — but do not over-redesign: readiness (glance rows, dots, counts, per-scene dropdown) is the approved exemplar; the real pain is scale on long projects (hundreds of scenes, scrolling for ages).

## What shipped

- **The Map** (`lib/island/places.ts`, `components/island/ToolMap.tsx`): Caps+W (jump) or the deck Map button opens a fixed spatial floorplan above the island — ten pipeline columns (Project, Write, Library, Prep·plan, Places & people, Departments, Shoot·day, Shoot·logs, Office, Post), every tool in one canonical home cell that never moves. Current place lit; previous place pre-highlighted so W then Enter bounces back (MRU ring, device-local, its own labelled strip); pipeline neighbours glow; type-to-filter dims non-matches in place; arrows/HJKL move spatially; Enter goes, Shift+Enter/Shift-click/long-press opens beside in split; phone is a bottom sheet with snap-paging columns. No vertical scroll anywhere.
- **Island clutter out:** route "next places" chips deleted from the deck (the Map is the door); Studio's "Next tab →" cycling deleted; brain `Dismiss:` chips deleted from the island (dismissal lives on the brain strip where the need is read; the jump itself stays). Brain lead no longer claims the W slot — W is the Map.
- **Paper edit address:** `?tab=post&section=paper` is now a real address (`StudioSection` + `SECTIONS_BY_TAB` + PostTab reads it), so the Map cell lands on the paper edit, not cut review.
- **SteppedDisc** (`components/ui/DiscSwitch.tsx`): the disc dial with 3+ ordered stops, state in words, click steps/wraps, arrows step without wrapping, `role="slider"`. First tool adoption: Colour look status (Planned → Test graded → Graded → Approved) replaces its dropdown. Adoption sweep rides 3.69 slice 2.
- Backlog 3.69 filed with slices 2–4, disc adoption, creation-first scope, readiness exemplar, and the long-list scale slice; 3.67 slice 4 (deck publishing sweep) cancelled by this doctrine, slice 5 folded into 3.69 slice 2.

## Not touched, on purpose

No tool surface was redesigned (scope brake). Descriptor toggles/actions that surfaces still publish (editor, lounge, projects, jobs) remain until slice 2 relocates each into its workflow. Island in split is slice 3.

## Verification

Unit: places registry (one home per Production view, hrefs, current-place, MRU, filter), ToolMap (lit/bounce/dim/Shift+Enter/arrows), SteppedDisc (words, wrap, arrows). E2E spec `e2e/island-tool-map.spec.ts` added for the local-stack suite. Typecheck/lint/test/build run locally before push; results on the PR's Verified line.
