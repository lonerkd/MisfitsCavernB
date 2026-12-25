# 2026-12-24 · Budget Excel export on the chart (3.79 d)

**PR**: TBD (`claude/budget-excel-chart`)
**Backlog**: 3.79 d — moving the Excel export onto the chart

## What shipped

- `lib/studio/budget-sheet.ts`: added `account?` field to `BudgetSheetLine`; when any line carries account info the sheet switches to chart mode — groups by real account number, subtotals named `1300 Direction`, lines with no account go to a "no account" section. Falls back to position-based numbering when no accounts are passed (preserves backward-compat for tests).
- `components/studio/production/MoneyView.tsx`: imports `accountFor` from `lib/industry/accounts` and passes it for each line in `budgetExcel()`, so the download is always in chart mode when the chart can file the line.
- `lib/studio/budget-sheet.test.ts`: 5 new tests covering chart mode (real account numbers in Account column, blank for unmapped, subtotal labels, grand total).

## Verified

- `npx vitest run lib/studio/budget-sheet.test.ts` → 13/13 passed (8 original + 5 new)
- `npx tsc --noEmit` → clean
- `npx eslint` on changed files → clean
- Not browser-verified (pure XML output with no visual; existing e2e does not cover this path)

## Not verified

- A real Excel open of the downloaded file (owner can open one; the XML structure is unchanged from what already worked)

## Still open in 3.79 d

- Contract-line mapping: explicitly linking a budget line to a person/vendor contract (L)
