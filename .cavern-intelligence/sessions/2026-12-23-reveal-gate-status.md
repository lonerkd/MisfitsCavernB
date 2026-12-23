# 2026-12-23: the Reveal Gate prints its own status (BACKLOG 3.49)

`node scripts/reveal-gate.mjs` reads GitHub (`gh api`) and prints the eight gate lines as PASS, FAIL, MANUAL or UNKNOWN; it exits 0 only when all pass. A night counts only if the full tier ran, so a green smoke run cannot cover a red night. Ranked gaps: `plans/2026-12-23-reveal-evidence.md`.

**First reading:** 0 of 8 proven; tests (0 of 7 nights), security (4 open P0/P1 review boxes) and production (drift check red) fail.

**Verified:** see the PR's Verified line. No screen changed.
