# 2026-12-26: STATE read against GitHub and the databases

Item 2 and Known issues were read against `main`, the open pull requests, the open issues and the workflow runs.

- Item 2: the staging-only `agent_reads` row is stale. `20261227050000_agent_reads` is on `main` and both migration histories hold it; drift on `main` is green.
- The handoff said "none waiting": #1775 (`20261228000400`) is open and unapplied, waiting for the owner.
- Known issues said the scheduled e2e was green. It is red since 2026-12-26 10:37 UTC (issue #1767): part 2 could not pull images (the registry's data limit), part 3 timed out in `e2e/mobile.spec.ts:98`. The second is unreproduced and unowned in this note.
- Drift is green 2026-12-26 (run 51953132849).

Not touched on purpose: the entries for 3.33, 3.42 and 3.44 (another lane's docs PR, #1774) and the owner calls carried forward (they are not re-checked here).
