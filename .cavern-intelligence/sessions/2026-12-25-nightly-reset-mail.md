# 2026-12-25: the nightly runs the password-reset journeys again (BACKLOG 3.49, gate line 1)

`npm run db:start` left the mail catcher out, so all four tests in `e2e/password-recovery.spec.ts` skipped on every
nightly while the run stayed green. The catcher now starts, and on a local stack a missing one fails the spec.
The cost is one small image pulled by each job that starts the stack.

**Verified:** see the PR's Verified line.
