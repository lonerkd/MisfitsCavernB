# Session - 2027-01-01: the admin home says whether it is getting worse (BACKLOG A0)

The queue-first admin home already led with the day's queues. Two of its cards now say more: **Errors, last 24 hours** shows whether the count is up, down or the same against the day before (`errorTrend`, from a second 24 hours of the same `client_errors` read), and **Support needs an answer** shows how many days the oldest open case has waited, as the reports card already did. No new tables and no migration: the counts still come from the reads the queue screens use, and a failed source still shows a dash.

**Verified:** `admin-queues.test.ts` (4 tests: the prior-day and oldest-case counts, the empty platform, the trend wording and its fallback); typecheck; lint on the page and the module; the admin specs against a local stack and a production build (listed in the PR).
