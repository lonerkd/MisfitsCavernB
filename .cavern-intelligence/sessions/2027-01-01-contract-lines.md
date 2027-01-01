# 2027-01-01: contract lines and a budget line's scene (BACKLOG 3.79 part 2), written, not applied

Migration `20270101210000_contract_lines_budget_scene.sql`, additive only (a new table, a column, a unique key, an invoker trigger), **not applied anywhere but the local stack** (owner, 2027-01-01: a migration is written, never applied, until the owner says yes).

- **Contract lines** (the owner's 2027-01-01 decision, "a small per-project table (line → account number) with the chart's own default"): each line of a Paperwork contract says what it pays for and its amount, links the budget line it draws on, and may carry an account number of its own. The chart files a line by its own number when it is on the chart, else by its budget line's account with the project's overrides, else under none (`contractLineAccount`, `contractTotalsByAccount` in `lib/industry/accounts.ts`; never a guess). Money's rules: `budget.read` to read, `budget.write` to write; agents as `budget_items` (`lib/api/table-scopes.ts`). Data layer `lib/supabase/contractLines.ts` checks a line before the database does.
- **A budget line's scene**: `budget_items.scene_id` (composite key, in the line's own project), backfilled where the line's text says "Scene N" and one scene carries that label. The scene passport's Budget chip counts lines linked by id, and reads the text only of lines that link no scene (`budgetLinesForScene`), so it behaves as before until the migration is applied.
- Not built: the line editor on a contract's Paperwork card and the committed-by-contract column in Money › Budget (both Office files); they follow the apply.

Verified: see the PR's Verified line.
