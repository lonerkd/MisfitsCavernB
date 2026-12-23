# 2026-12-10 — e2e red issue names specs, dedupes, and self-clears; agent-status writes only on change

Owner direction: a red scheduled e2e must surface where he already looks, and the agent-status issue
should update only when necessary (the Dec 3 sync-batching principle). A 6-hourly full-suite cadence
was considered and held by the owner the same night: at the current iteration speed the suite is red
more often than green (20 of the last 23 scheduled runs failed; green only Dec 7–9 after a fix batch).
His call instead: **smoke core every 6 hours + full suite nightly**. `e2e/smoke.txt` names the 13
door-everyone-walks-through specs (sign-in, route smoke, studio journey, writing loop, share pages,
portfolio page, island, search); `scripts/e2e-report.mjs` is the one reporter for both tiers
(`smoke-red` alarm-grade, `e2e-red` tracking), deduped by signature, closed by the next green run.
The lag fix at the source is gate check 11: a PR adding 60+ lines under `app/` or `components/`
touches an e2e spec or waives with `No e2e update needed: <why>` — surfaces and specs move together
or the reason is on the record.

The surfacing half already existed (since 2026-11-18, one `e2e-red` issue) but the comment named no
specs, repeated on every failing run, and nothing closed the issue on green — closing was manual, so
the board only ever filled up. Now: a concurrency group (a newer run supersedes a stuck one), the failure comment lists the failing specs from Playwright's
result folders with a signature marker, an unchanged shard+specs signature does not comment again, and
a `resolve` job comments and closes the issue on a green scheduled run.

Cost, measured: 193 spec files, ~332 tests; ~69 runner-minutes per full run across the 5 shards
(runs 71/70), wall ~15 min; smoke core ~9 min in one shard (setup dominates). Chosen split ≈ 96
min/day vs 69 for the old daily full run; a 6-hourly full suite would be ~276/day. The repo is
public, so standard-runner minutes are free; if it ever goes private the split still fits the 2,000
free minutes for ~3 weeks a month, the 6-hourly full suite would not fit one week.

`scripts/agent-status.mjs --write` now compares the new report with the issue's current body after
stripping the volatile bits (generated-at timestamp, "xh ago") and skips the rewrite when nothing
material changed (`normalizeReport`, unit-tested in `scripts/agent-status.test.mjs`). The 6-hour check
stays; the churn goes.

Agent-setup audit (owner asked what it is and whether it was ever set up): `agent-claude.yml` is the
label-triggered Claude worker — it worked end to end once (issue #326 → PR #353, 2026-11-01) and has
been dormant since because there are no backlog issues to label (0 open; `backlog-to-issues --create`
was never run or its issues are closed) — its 61 recorded runs are all skipped label events.
`agent-autopilot.yml` (daily Copilot dispatch) has never dispatched: 42 runs, all skipped, because
`AGENT_AUTOPILOT_ENABLED` was never set and `COPILOT_ASSIGN_PAT` never added — by design, pending a
trusted trial. `agent-status.yml` runs fine (96 runs) but was rewriting issue #316 every 6 hours
regardless; gated by this change. Recommendation recorded for the owner: keep all three, delete none —
the worker is one label away from useful, the autopilot is inert until deliberately enabled, and
status now costs nothing when nothing changed. Deleting any of them is an owner call.
