# Session - 2026-11-28: the nightly's breakdown-doubt failure was the spec's own fixture (#731)

`e2e/breakdown-doubt.spec.ts` expected no note on its "plain" scene 2, but SAM spoke only once there, which the reader rightly marks as doubtful (both scene ordinals, checked with `doubtfulScenes`). Scene 2 is now plain action, which it does not mark. No app change.

**Verified:** the reader's doubtful scenes for both fixtures (old: scenes 1 and 2; new: scene 1 only). Then run in the browser (below).

**Also:** `breakdown-categories-phone` expected the readiness numbers on screen at once; #816 put each row's numbers behind a tap, so the spec taps the row first. Both specs run against a local stack and a production build: 5 passed.

**Also:** `/hub` is the old address of the updates feed and redirects to `/#updates` on purpose; `community-page` and `home-routing` expected a bare `/` for it. Both signed-in routing tests pass. Still failing in `home-routing`: its phone test, which looks for the menu button the compact island replaced (#793).
