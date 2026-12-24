# 2026-12-24: industry rules as data, first slice (3.79 (d)): turnaround and first meal on the call sheet

- **Data:** `lib/industry/rules.ts` holds `INDUSTRY_RULES` (turnaround 10 h, first meal within 6 h of call), `DOOD_CODES`, and pure helpers (`restHours`, `turnaroundCheck`, `mealDueBy`, `hoursText`). A wrap earlier on the clock than the call counts as after midnight.
- **Reader:** an open day on the call sheet (`CallSheetsPanel` `DayEditor`) shows the rest since the nearest earlier day's wrap (a warning when it is under the rule, a quiet line otherwise) and when the first meal is due. It needs the dates, the previous wrap and this call; with any missing it says nothing.
- **Left in 3.79 (d):** meal penalties, the DOOD report's own codes, the chart of accounts, per-project overrides. (c), the fact store and event stream, is untouched.
- Tests: `lib/industry/rules.test.ts` (6), `e2e/call-sheet-turnaround.spec.ts` (a 9 h rest warns, a changed date flips it to the quiet line, the meal time shows).

Verified: typecheck, lint, unit tests, build; local stack with a production build: the new spec passes, `call-sheets` and `call-sheet-safety` pass; screenshot of Day 2 read (warning in red, meal line below). Not verified: a real production with different terms (the numbers are defaults).

**Unparked (2026-12-24):** the owner said yes to taking 3.79 (d); this is its first slice, landed as one PR.
