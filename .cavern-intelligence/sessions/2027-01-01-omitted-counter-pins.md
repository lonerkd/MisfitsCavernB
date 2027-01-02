# 2027-01-01: omitted scenes leave every scene counter (deep review #1911 P3)

`omitted-scene-counts.test.ts` already pinned `scenes` (progress and graph) and `project_context` exclusion via the sync path. `phase-signals.test.ts` now also pins the other two counters the review named: a wrapped, table-read scene increments `scenes`, `scenes_read` and `scenes_wrapped`, and once omitted all three return to the before counts. Test only; the `not omitted` filters in `project_progress` (through `20270101110000`) were already correct.

Verified: `npm run test:integration -- tests/integration/phase-signals.test.ts tests/integration/omitted-scene-counts.test.ts` (13 passed).
