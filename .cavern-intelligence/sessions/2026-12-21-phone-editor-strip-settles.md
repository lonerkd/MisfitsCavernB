# 2026-12-21: the phone editor spec waits for the strip to reach the keyboard

- **Symptom:** `e2e/phone-editor.spec.ts` (portrait) once failed in full run 50638678665 and passed on retry: the writing strip's bottom edge read 659 px where the keyboard's top is 324.
- **Cause:** the spec read the strip's box once, straight after `toBeVisible()`. The strip is visible a moment before it has moved up onto the keyboard after `__setKb`, so a read in that moment sees it still at the bottom of the screen (659 is the bottom of the viewport). Not a product defect: the final position is right.
- **Change (spec only):** the strip's bottom edge and the bar's offset from the keyboard's top are polled (`expect.poll`) to the same limits as before (`top + 1` and 2 px).
- **Proof:** on a production build against the local stack, both orientations passed in two repeats (4 of 4).
