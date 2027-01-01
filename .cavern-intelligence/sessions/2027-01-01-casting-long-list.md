# 2027-01-01 — Casting board: leads on show, the rest in a fading scroll list

Peter (77 characters on Femme Fatale): the casting list pushed the cast board far down. The character column now stays sticky, shows up to five leads (most scenes, at least half the top count) and puts everyone else in a capped scroll list with top and bottom fades (`VerticalFadeScroller` in `components/ui/fades.tsx`). Under nine characters nothing changes.

The Cast page's own list (the 77 rows above the board, which is what Peter hit) gets the same treatment: up to five leads, the rest in a fading window. Looked at in a browser at 1400 and 390 wide with a 77-character seeded script. Not done: other long-list tools and the Studio left column.

A link that means "cast them" now ends in `#casting-board` (the board's element id; the brief's Cast move uses it) and the board scrolls itself into view once loaded. Spec: `e2e/casting-link-lands-on-board.spec.ts`.
