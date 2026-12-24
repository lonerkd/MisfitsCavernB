# 2026-12-24: per-project chart-of-accounts overrides (3.79 (d), third slice)

- **No schema:** the override lives in `projects.settings.accountOverrides` (`Record<lineId, accountNumber>`), written through the existing owner-only `patch_project_settings`. No migration, no auth change.
- **Precedence (`lib/industry/accounts.ts`):** 1) the line's override, when it names an account on the chart; 2) the chart's default by the line's group (description); 3) the default by the line's own name; 4) no account, with the warning. An override naming a number that is not on the chart is ignored, never guessed at. Reset = drop the entry. With no override the output is exactly what #1474 produced (tested: `groupByAccount(lines, {})` equals `groupByAccount(lines)`).
- **UI:** each row in Money › Budget by account has a "Filed under" select for the owner (Default / any account, "Back to the default" on an overridden line); everyone else sees "Set by the owner". Overrides of deleted lines are pruned on the next write. The print view follows the same result.
- **Still not on the chart:** the Excel export numbers by position and ignores overrides (unchanged). Moving it onto the chart is queued.
- **Queue next:** contract lines (the chart needs them as a source before it can file crew deals), then the export on the chart.
- Tests: `lib/industry/accounts.test.ts` (6 → 13), `e2e/budget-accounts.spec.ts` (a second test: file under Crew, stored shape, reload, reset).
