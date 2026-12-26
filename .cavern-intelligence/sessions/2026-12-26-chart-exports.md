# 2026-12-26: the chart of accounts reaches the exports (3.79 (d), fourth slice)

- **Gap:** #1494 put the Excel export on the chart but filed lines by the chart's default only, so an owner's override (#1480) showed on the screen and not in the file; a budget with no known line was still numbered by position; the print and CSV had no account at all.
- **One resolver:** `accountsByLine(lines, overrides)` in `lib/industry/accounts.ts` (precedence: override, group default, name default, none) is what the Excel file, the print/PDF and the CSV read. `noAccountWarning` is the one sentence for lines on no account.
- **Excel:** a line carrying `account: null` is chart mode, so nothing is numbered by position any more (an all-unknown budget used to get 1101, 1201...); the Account cell is blank and a muted row under the title says "N lines have no account: names". A caller that passes no `account` key at all gets the old positional sheet (only tests do).
- **Print / CSV (`budgetDoc`):** an Account column first (blank for an unknown line) and a warning note. The CSV is tables only, so it carries the blank Account and not the sentence. **Column change, flagged:** the printed budget and its CSV gain "Account" as the first column.
- **Also fixed:** `e2e/budget-fringes.spec.ts` still parsed the download as SpreadsheetML text since the button writes .xlsx (#1637); it now reads the worksheet part.
- **No migration.** Contract-line mapping: the project holds no contract lines to read yet, so it stays queued (3.79 (d)).
- Tests: `accounts.test.ts` (+3), `budget-sheet.test.ts` (+3), `budget-print.test.ts` (+2), `e2e/budget-accounts.spec.ts` (+1: override and reset in the real .xlsx and CSV).
