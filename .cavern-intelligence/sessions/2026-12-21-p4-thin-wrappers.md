# 2026-12-21 — P4 slice 4: Colour and Titles load, fail and empty in the suite's own way

Colour and Titles showed nothing while loading, a raw `<button>` in the load-error line and a bare paragraph when empty. They now show a `SkeletonList` while loading, a `Button` on the error, and an `EmptyState`. Doods (`DoodView`) and Permit (`PermitView`, which is Paperwork narrowed to permits) are thin wrappers over tools that already have these states, so they needed no change. Left: slice 5 (the large tools' workflow walk: OnSet, Stripboard, Breakdown, Readiness).

Verified: tsc, eslint, design census (refreshed, it shrank); production build on the local stack and `e2e/report-logs-edit.spec.ts` (colour and titles empty states, plus the rest of the file), 10 passed. The loading skeleton and the error line with its retry are rendered and checked in `FinishToolStates.test.tsx` (too brief to catch in the browser).
