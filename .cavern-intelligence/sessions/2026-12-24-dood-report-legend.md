# 2026-12-24: the printed day-out-of-days legend reads the shared codes (3.79 d)

- Stacked on the DOOD codes change: the printed report's legend was a typed string; it is now built from `DOOD_CODES`, for `DERIVED_DOOD_CODES` only, so paper names no code that cannot appear.
- The DOOD browser spec never scheduled its scenes (they did not exist yet when it looked) and failed locally; it now waits for them. CI skips it.
- Seen, not changed: the screen's legend lists all eight codes, including R, T and WT, which nothing derives.

**Verified:** see the PR's Verified line.
