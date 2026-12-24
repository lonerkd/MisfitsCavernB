# 2026-12-23: e2e-red, the island's Home link with a badge (issue #1374, BACKLOG 3.84)

- **Cause, reproduced:** an unread "What's new" post renames the island's Home link to "Home, 1 new". The full tier shares a database, so a post from an earlier spec broke exact-name "Home" checks: `home-routing` (flaky in run 51314716359 and in a local run of shard 1), and, with a post published, `island` and `mobile`. They now accept the badge (`e2e/support/home.ts`); `home-routing` publishes its own post so the badge is there every run.
- **`real-data` promos, not reproduced:** passes alone, at 4x and 8x CPU throttle (12 of 12) and in shard 1 (72 passed, 4 skipped, 1 flaky). CI showed Add disabled with the platform filled. The spec now asserts the title first, so a repeat names the empty field. #1374 stays open until a full run is green.
- **CodeQL (3.84):** rescanned, nothing new; detail in the backlog item.

**Verified:** see the PR's Verified line.
