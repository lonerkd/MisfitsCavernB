# 2026-12-10 — the gate learns the house phrasing for "not ready"

From the Dec 5–9 flaw audit (78 PRs, Copilot quota exhausted throughout): check 10 in `scripts/pr-gate.mjs`
only caught a negation directly against the verb, and any line mentioning staging was exempt, so residual-gap
lines naming a browser look or an e2e spec merged risk/high UI unlooked-at (30 of 78 PRs carried such a line).

`unrunClaims(body)` is now exported and unit-tested (`scripts/pr-gate.test.mjs`): a residual-gap line naming
something a session could have done fails in either phrasing; the staging exemption is scoped to staging as the
thing checked; the honest device/person/staging-apply sentence still passes. The gate workflow runs the base
branch's copy, so this takes effect from the next PR.

Verified by CI on the PR head (unit tests incl. the new cases, gate job). No app code touched.
