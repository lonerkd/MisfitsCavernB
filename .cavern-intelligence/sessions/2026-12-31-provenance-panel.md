# 2026-12-31: ProvenancePanel on the thing card — where a thing came from, drawn (3.88 P4b, second half)

The walk, routes and tiers landed 2026-12-26 (`lib/core/provenance.ts`, `GET …/provenance/{eid}`); no screen consumed them. Now the thing card traces its own chain:

- **`components/film/ProvenancePanel.tsx`** mounts in `EntityCard` after BranchedBoards: the chain grouped by tier (`byTier`, tier order, root left out) with each node's link kinds annotated and backwards `derived_from` edges flagged "out of order"; the keeper's own line — "You kept the spark this came from on {date}" — from `kept_from`, which the route already scopes to the reader so nobody else's spark leaks. Nodes open in the card trail like every other connection. Loading (via the suite's `useLoad`), a failure with Try again, the nothing-linked-yet state, and the truncated-chain note are each drawn.
- **`getProvenance`** joins `lib/intake/client.ts` (same call shape as the Sparks calls).
- **`e2e/intake-spark.spec.ts`** grows a third test: the promoted spark's card, opened from Things, shows "Where this came from" and the kept-from line. That locator matters: the card is a `dialog`, and the Studio rail is the page's `complementary` — filtering the wrong landmark cost one red run to learn.

Verified: typecheck; eslint on changed files; `ProvenancePanel.test.tsx` 5/5 (tier groups + kept_from, node-open, empty, truncated, failure + retry); `e2e/intake-spark.spec.ts` 3/3 on the local stack against a production build. Full unit suite: CI `checks` arbitrates (local environment-red pattern). No migration. Intake P4b is complete; the slice-6 unfurl integration test remains (backlog 3.88).
