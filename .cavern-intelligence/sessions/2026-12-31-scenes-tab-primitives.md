# 2026-12-31: the Scenes tab's controls on the shared primitives (3.73 wave 2)

`components/studio/tabs/ScenesTab.tsx` had 8 raw controls. On the suite's primitives now: the script picker (`Select`), Re-read and In script (`Button variant="ghost" size="sm"`), the + Reference button (`Button`), and the scene note box (`Textarea` — auto-growing). Raw controls in the file: 3 (button 6 → 3): the colour swatches, the media thumbnail button and the unlink × stay custom on purpose (they are colour/geometry controls, not standard affordances).

`scripts/primitive-adoption-baseline.json` re-written (shrinks only: 403 → 398 raw controls, 140 files), and the ratchet test passes (`scripts/primitive-adoption.test.mjs` 3/3).

Verified: typecheck; eslint; `ScenesTab.test.tsx` 3/3; `e2e/studio-ia.spec.ts` (Scenes tab address and seven sections) and `e2e/studio-journey.spec.ts` (clicks the shared Reference button, types in the note, runs the whole journey) green against a production build on the local stack. No migration.
