# 2026-12-21: the on-set clock spec runs at any hour

- **Was:** the first test of `e2e/island-onset-clock.spec.ts` skipped itself within three hours of local midnight (it seeds "3 hours ago" and "1 hour from now" around the real time and needs them on one date).
- **Now:** the times are built from noon today and the browser clock is pinned to that noon after sign-in (the same pin as the coverage spec; before sign-in the session never completes). The pill's regexes and the flip to "over" are unchanged.
- **Proof:** on a production build against the local stack, 4 of 4 passed in two repeats (both tests, none skipped) with the real time at about 07:00 UTC.
