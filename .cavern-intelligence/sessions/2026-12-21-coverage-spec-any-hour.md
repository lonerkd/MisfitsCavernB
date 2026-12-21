# 2026-12-21: the coverage spec runs at any hour

- **Was:** `e2e/coverage.spec.ts` skipped itself before 04:00 and after 21:00 (its times are built around "now" and must stay on one date), so the nightly run never exercised the coverage tracker in the small hours.
- **Now:** every time is built from noon today and the browser's clock is pinned to that noon after sign-in (`page.clock.setFixedTime`; before sign-in the session never completes against a pinned clock). Call, rolling and wrap fall on one date whatever the real hour. The assertions are unchanged.
- **Proof:** on a production build against the local stack, 2 of 2 passed with the real time at 06:40 UTC, so the pinned noon, not the real hour, drove it; a first attempt that pinned the clock before sign-in timed out at `waitForURL`, which is why the line sits after it.
- **Left:** `island-onset-clock`'s first test skips within three hours of midnight too; the same pin would work there (its assertions read the live pill, so it needs its own look).
