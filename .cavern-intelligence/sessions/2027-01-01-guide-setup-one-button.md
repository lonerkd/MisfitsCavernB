# 2027-01-01 — the guide's setup waits behind one button (3.57)

Owner (2026-12-28): next up, guide, milestones and the map must not overlap or take more of the page.

Looked at the project page top to bottom on the local stack: on a project whose guide was never set up, the Path panel opened a four-question form ("How do you work?", about 500 px tall on desktop) on every project, pushing everything under it down. It now shows a button, "Set up the guide · four questions", beside "The map" and "Shaping this project"; `#guide` still opens it, and a guide that is put away or turned off keeps its small row as before. `e2e/guides.spec.ts` clicks the button first.

Left: the phase panel's milestones, the Path's whole-path step list and the map's places still list the same steps; the map is collapsed by default, so it no longer shows them twice at once, but the phase panel and the whole path can. Which one survives is a design call (the phase panel carries the actions: move phase, gate, format).

Verified: typecheck, eslint, and `e2e/guides.spec.ts`, `e2e/phases.spec.ts`, `e2e/phase-lock.spec.ts` (7 passed) on a production build against the local stack; looked at the panel at 1280 and 390 px.
