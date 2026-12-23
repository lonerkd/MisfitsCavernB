# Session - 2026-12-07: the open island keeps showing the call (nightly issue #731)

The nightly e2e's last red shard (`e2e/island-call.spec.ts`: "In voice · room" gone after going Home through the island) was not a dropped call. In the nightly's trace the island is pinned open: on a slow runner the first press on Home landed after the spec's 4-second wait, the spec pressed Home again on the Home page, and a press on the island pins it open. An open island showed its deck and nothing about the call.

**Changed (no migration):** `EcosystemTaskbar.tsx` — an open island (pointer, key or the dot) keeps the call's label and Mute / Room / Leave in the deck's handle row. `e2e/island-call.spec.ts` — `goTo` stops when the page is already where it is going, and a new step opens the island mid-call and checks the call, Mute and Leave are still on it.

**Verified:** typecheck; `e2e/island-call.spec.ts` against a local stack and a production build; looked at the open island in a screenshot (call label and three buttons beside "Home", nothing overlapping). Not run on a phone.
