# 2026-12-25: 3.58 reconciled against the code (no product change)

Removed from `backlog-detail.md` 3.58 as done: the project brain's B0 to B3, Jobs J3 and J4, and Sound S4. Each was already marked
BUILT with "done-when not checked"; the done-whens were checked here against the tests: `lib/brain/rank.test.ts` (unblock ordering),
`suggest.test.ts` and `island.test.ts` (nothing blocked shows nothing, wrong role not shown, a dismissed need never returns),
`BrainIslandControls.test.tsx`, `assemble.test.ts` (the shared read), `cavern.test.ts` (B3 rooms). B4's one leftover (the
breakdown's offers on the hub) stays.

Left alone on purpose: A0 and P0/P3/P4 (other lanes), and S3, which is owner-gated: his condition is a one-page proposal of the
contract's shape before any code lands.

**Verified:** docs only; `npm run sync-intel` and the intel checks run, see the PR's Verified line.
