# Session - 2026-11-28: the nightly's breakdown-doubt failure was the spec's own fixture (#731)

`e2e/breakdown-doubt.spec.ts` expected no note on its "plain" scene 2, but SAM spoke only once there, which the reader rightly marks as doubtful (both scene ordinals, checked with `doubtfulScenes`). Scene 2 is now plain action, which it does not mark. No app change.

**Verified:** the reader's doubtful scenes for both fixtures (old: scenes 1 and 2; new: scene 1 only). The browser spec itself needs a local stack.
