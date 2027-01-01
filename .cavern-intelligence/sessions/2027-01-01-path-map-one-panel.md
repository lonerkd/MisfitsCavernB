# 2027-01-01 — the map folds into the Path panel (3.57)

Owner (2026-12-28): next up, guide, milestones and the map should not overlap or add a second design logic to the page.

The project page stacked four guidance blocks: the Next press, the phase panel (milestones), the Path panel (guide, brief) and, below it, the map as its own section. The map now sits inside the Path panel behind a "The map" button beside "The whole path" and "Shaping this project"; `#map` opens it (`pathPartFor` returns `place`). Nothing else changed: the Next press, the phase panel and the Path's own parts are as they were.

Not done (each needs a look or a call): the phase panel's milestones and the Path's step list still say similar things; folding them is a design call after the owner has seen this. Guidance that names a part of a page (`ToolGuidance` in Studio tabs) is not touched, and the Studio URL change by section is in flight elsewhere.

Verified: typecheck, eslint and the vitest files in `components/path` and `components/guides` pass. Not looked at in a browser in this session (no local stack was started), so the fold's look and the finished-Path one-line state from #1888 are unchecked.
