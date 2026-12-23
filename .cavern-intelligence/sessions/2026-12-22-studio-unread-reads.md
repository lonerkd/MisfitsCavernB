# Studio: three failed reads that looked like empty answers

- **Budget lines (Studio › Money):** a failed "already posted to Jobs" read showed every line as unposted, so one could be posted twice. Posting is now off until the read succeeds; an error with Retry says why.
- **Casting shortlist:** a failed read said "No one shortlisted". It now shows an error with Retry, shows the empty text only after a successful read, and does not show the previous role's people while the next one loads.
- **Printed casting sheet:** failed reads of every role's notes and shortlist printed as none. They now join the board's "Could not read …" bar, and the sheet refuses to print until both have been read.

Tests: `BudgetLines.test.tsx`, `CandidateShortlist.test.tsx` (new), `CastingBoard.unread.test.tsx`, and an aborted read then Retry in `e2e/budget-lines.spec.ts` and `e2e/casting-candidates.spec.ts`.
