# 2026-12-21: "Why this?" on the island, as a second pill button (default A)

**Default decided (Peter, 2026-12-21: "A, a second pill button, reversible, documented"):** each brain need on the Studio island's pill now has a second button right after it, "Why this?". Pressing it shows the reason as a toast: what the brain read, what it found, why it ranks first, and why this viewer sees it (`whyLine` in `lib/brain/why.ts`, one sentence made from `whyNeed`, the same words the hub's card uses). It does not navigate, so the pill stays a switching verb for the need itself. Suggestions (the breakdown and stripboard offers) get no Why button (they have no need behind them).

**Reversible:** one line in `app/(suite)/studio/page.tsx` (`jumps: brain.flatMap`, back to `brain.map` drops it) and the `why` field set in `BrainIslandControls`; nothing is stored. Choosing B (long-press) or C (card only) later changes only those lines.

**Not done:** the hub's island (`HubIslandControls`) does not carry it yet; the breakdown offers on the hub still need script text there (not built).

Verified: `tsc`, eslint on the touched files, unit tests (`whyLine`; `BrainIslandControls` controls carry `why`; the island-actions guard now expects `brain.flatMap` and the Why button; `components/studio` and `lib/brain` pass). Looked at in Chromium (production build, local stack, an Anime project with one episode lacking answers): the island pill shows two "Why this?" buttons, and pressing one shows "Read from the brief. Development: 0 of 13 answered — next: Genre Nothing else open holds up more of the schedule. Anyone who can shape the project can act on it."
