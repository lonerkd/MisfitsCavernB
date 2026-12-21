# 2026-12-21: the call sheets panel says when the board is not split into days

On a freshly imported script every scene sits on day 1, so the call sheets panel offered one "Day 1" sheet for all of them with no hint why. It now carries the Schedule header's own finding (`isUnsplitBoard`): "Every scene is still on day 1, so there is one sheet for all of them. Split the board into shoot days in the Schedule first and each day gets its own sheet." (`unsplitCallSheetNote` in `lib/studio/stripboard.ts`, shown in `CallSheetsPanel`). Not a schema change.

**Ledger:** slice = 3.65 unsplit note on call sheets · this PR · tests: `stripboard.test.ts` (1 new), `e2e/call-sheet-unsplit.spec.ts` · next: `lib/today/looks.ts` on a fresh import, or another no-owner slice. Also rides here: 3.81 read corrected (`2026-12-21-csp-reports-retention.md`).

Verified: vitest stripboard (9 passed), tsc, eslint; dev server on the local stack and the new spec (1 passed); the panel screenshot looked at.
