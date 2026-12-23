# Session - 2026-12-23: the e2e-red issue named specs that had passed on retry

`scripts/e2e-report.mjs` listed every result folder. It now names what failed every attempt, says how many it left out, and dedupes against the issue body too. `switch-consistency` compared Windows paths with forward slashes.

Verified: `e2e-report` and `switch-consistency` tests 14 passed; eslint clean. The report has not run in a scheduled run yet.
