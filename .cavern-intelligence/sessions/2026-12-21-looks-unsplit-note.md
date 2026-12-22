# 2026-12-21: the looks card on Home says when day 1 is everything because the board was never split

`lookDay` (`lib/today/looks.ts`) files a scene with no shoot day under day 1, so on a freshly imported script the wardrobe and make-up card's "day 1" listed every scene with no hint why. For day 1 of an unsplit board (`isUnsplitBoard`) it now adds "Every scene is still on day 1, so these looks cover the whole script until the board is split into shoot days" to the day's attention list.

**Ledger:** slice = 3.65 looks.ts unsplit wording · this PR · tests: `lib/today/looks.test.ts` (1 new), `e2e/looks-day.spec.ts` asserts it · next: none left in my lane that needs no owner (see PR).
**Noticed, not changed:** on that card the scene title and its looks run together ("KITCHEN - DAYMAYA: Red coat"), existing styling in `YourDay.tsx`.

Verified: vitest lib/today (95 passed), tsc, eslint; dev server on the local stack and `e2e/looks-day.spec.ts` (1 passed); the card screenshot looked at.
