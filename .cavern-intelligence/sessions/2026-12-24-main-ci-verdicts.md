# 2026-12-24: every merge to `main` gets a CI verdict (nightly review #1508, P1)

- **The nine failed `main` runs:** 7 were the committed route inventory going stale (fixed by #1503); one was a test opening a real socket (#1447); one was `inline-controls.test.ts` passing 5 s under coverage (run 51464644355), now allowed 30 s.
- **Cancelled runs:** pushes to `main` shared one concurrency group, so each merge cancelled the run before it. Grouped by commit now. The repository is public, so the extra Actions minutes are not billed.
- **Drift (the review's P2):** `production-drift.yml` passed on `c2e3cfbc`, which contains #1505.

**Verified:** see the PR's Verified line.
