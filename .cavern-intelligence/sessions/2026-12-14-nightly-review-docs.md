# 2026-12-14 — Nightly review #1207: the docs half

Cloud session, no Supabase connector and no Docker, so the review's migration apply and the red e2e (#1091, #1099) are **not** done here.

**Did:** read the intelligence folder, bible and screens; renumbered the BACKLOG collisions (speed is now 3.76, Google 3.77; the design waves keep 3.72 and 3.73; the plan and 3.75's cross-reference follow); added `internal.shared_link_author` and `internal.notify_signing` to `database-and-security.md` §2.D; rewrote STATE's handoff to `c002c13` and moved the Dec 12 text to `STATE-history.md`.

**Found, not done:** `20261213235000_realtime_unheard_tables.sql` awaits apply (production, staging, then the drift dispatch). `notify_review` and `notify_signing` carry no explicit `REVOKE` (only the `internal` schema not being exposed protects them): a hardening migration candidate, solo per RULES 9.

Verified: `npm run sync-intel` output below in the PR. Not verified: nothing app-visible changed.

**CI on main at #1188 (checked 2026-12-14):** not the port flake. The `checks` job failed on `npm run budget`: `/projects/[id]` measured 544.6 kB against 543. Later budget bumps in `performance-budget.json` cleared it, and every main CI run since (Dec 13 11:49Z to Dec 14 01:27Z) is green. Nothing left to fix there.
