# 2026-12-24: the gate asks for the note `main` asks for (BACKLOG 3.40)

`main`'s CI failed twice after a test-only PR merged without a session note: the gate only asked for one when source changed, while `check-sessions` asks every PR whose title is not `docs` or a dependency bump. The gate now applies that rule too. It is one file copied from the base branch, so it repeats the title rule; a test keeps the two the same.

The other `main` failures in that day's nightly review (#1508): the inventory drift check (removed by #1503) and one unhandled socket error, recorded under 3.40.

**Verified:** see the PR's Verified line.
