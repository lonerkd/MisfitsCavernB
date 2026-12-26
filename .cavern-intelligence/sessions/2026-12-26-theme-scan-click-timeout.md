# Session - 2026-12-26: the theme scan waits longer for a click (BACKLOG 3.35)

In CI `mobile-audit` reported three states "could not be opened" (Delete account, the Breakdown drawer, the Link copied toast): 8 s clicks timed out on a cold server. All click and fill waits in `scripts/theme-scan.mjs` are now one constant, 20 s. The states are still opened and scanned; a state that cannot open still fails the run.

**Verified:** `node --check`; the same states opened locally in earlier runs. Not re-run in CI yet.
