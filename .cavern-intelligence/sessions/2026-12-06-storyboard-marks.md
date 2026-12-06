# Session - 2026-12-06: arrows and tags on a storyboard frame (parity gap 6)

A shot's frame can now carry **arrows** (drag across the frame in drawing mode; click an arrow to remove it; "Clear arrows") and **tags** ("push in", "OTS"; type and press Enter; × removes). Up to 12 arrows and 8 tags a shot. Arrows live in a 1600 x 900 box, so they keep their shape at any card size (`lib/studio/storyboard-marks.ts`, `components/studio/shots/FrameMarks.tsx`). While drawing, the card's drag-to-reorder is off so the drag draws instead of moving the card.

**Migration `20261206000300_shot_storyboard_marks.sql`:** `shots.frame_arrows jsonb` (default `[]`, an array of at most 12, at most 2,000 bytes) and `shots.frame_tags text[]` (default `{}`, at most 8, 240 characters). No new policy: the columns ride the existing "shots access" row policy. Types and `schema.fingerprint` regenerated. Applied to production then staging by hand after merge, then the drift check.

**Verified:** typecheck, lint, unit tests for the pure helpers; `tests/integration/shot-marks.test.ts` (owner writes, crew reads and writes, outsider sees and changes nothing, the database refuses 13 arrows, a non-array, 9 tags, over-long tags); `e2e/storyboard-marks.spec.ts` on a fresh local stack and a production build (tag, draw, reload, remove). Looked at the card in a browser (the arrow draws over the framing figure). Not checked on a real phone or with a stylus.

**Left (S):** arrows and tags are not yet on the printed shot list or the shot list's search; a keyboard-only way to place an arrow (today the drawing mode is pointer-only; tags are fully keyboard).
