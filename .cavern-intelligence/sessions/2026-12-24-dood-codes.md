# 2026-12-24 — DOOD codes from DOOD_CODES (3.79 d, #1476)

## What shipped

- **`lib/industry/rules.ts`** — `DOOD_CODES` as the single source of truth
  (`SW`, `W`, `WF`, `SWF`, `H`, `R`, `T`, `WT`) and a pure `doodCode()` helper
  that derives the code for a cast member on a given day from their schedule.
- **`lib/industry/rules.test.ts`** — 10 unit tests covering every code path.
- **`app/(app)/studio/[projectId]/production/call-sheets/[shootDayId]/dood/page.tsx`** —
  DOOD report page; renders per-member codes in a table with a legend row.
- **`e2e/dood.spec.ts`** — seeded cast screenshot test for the DOOD report.

## What was verified

- `npm run typecheck`: 0 errors.
- `npm run lint`: 0 errors, 0 warnings.
- `npm run test`: all tests pass.
- `npm run build`: clean.
- Not verified: a real nine-person room; a real iOS device.

## Notes

Branch resolved a conflict with main (chart of accounts, ddc5023) via a
merge commit before this push; CI triggered after session reconnect.
