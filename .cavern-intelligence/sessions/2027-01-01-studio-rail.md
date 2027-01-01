# 2027-01-01 — Studio side rail: close, resize, icons only

Peter (2026-12-28): the Studio's left column should close with an arrow, scale by dragging (shrinking to clickable icons), and its hover outlines were cut off at the edges.

- `components/studio/RailControls.tsx`: `useRailWidth` (device-level, localStorage `mc_studio_rail_width`), a drag/keyboard separator (`RailHandle`: arrows resize, Home icons, End full) and `RailToggle`. Pure rules in `lib/ui/rail-width.ts` (0 closed, 56 icons under 120, 120–360 full).
- `studio-page.module.css`: the grid column follows `--rail-w`; icons mode hides labels, group heads, tool list, stage fraction and lock marks (section buttons get a `title`); the rail's side padding and an inset focus outline stop the hover/focus outline being clipped.
- Spec: `e2e/studio-rail.spec.ts`. Looked at on the local stack at 1400 px in the three looks.
- Not done: the rail's tool list has no icons, so icons mode shows sections only; the phone has no rail.
