# 2026-12-25: the Scene field's retry (3.37)

On top of #1568, which made the shared Scene field say the scenes could not be read: the field now also offers Try again, above the control so the row's inputs stay on one line. `onRetry` is a required prop, passed by all 14 views. Two lanes built the same fix at once; check open PRs again just before pushing.

Verified: see the PR's Verified line.
