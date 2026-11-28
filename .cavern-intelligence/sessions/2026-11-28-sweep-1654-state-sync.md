# 2026-11-28 16:54 CST sweep — STATE sync (#860)

## What this run found

- **#856 MERGED** (feat(characters) 4.8 slice 2; squash `13415c8e`, 16:31 CST; merged by lonerkd; no API review recorded — the gate check passed on its head; backlog-detail.md 4.8 updated, blob `84162532`, 170,159 bytes).
- **#857 MERGED** (feat(post) 3.52 finishing path; squash `6892105`, 16:55 CST; merged by lonerkd mid-run — this run's first `list_pull_requests state=open` still showed it open; risk/high, gate passed on its rebased head `c117daa`).
- **✅ #857 mobile-audit red RESOLVED** — rebased head `c117daa` PASSED (run 46197773931, 16:39 CST); all checks green on the head. The audit red now rides nowhere.
- **Main CI GREEN on `e981e7a0`** (checks/database/sbom/history/changes success; Supabase Preview failure = standing) — resolves the in-progress item the 15:54 run left open. **Main CI GREEN on `13415c8e`** (CI run 46197119551, push, 16:31 CST: checks/database/sbom/history/changes/drift success; secret scan 46197119515 + SBOM 46197119549 success).
- **Drift GREEN on `13415c8e`** (push run 46197119578 + dispatch 46197185202, 16:31–16:32 CST) — the #856 migrations were already in production at merge, no red first.
- **🔴 Drift RED on the #857 merge** (push run 46199054374, 16:55 CST, on `6892105`, job 141146884969): `db:drift` found the #857 set in the repo but not in production — `post_items` columns `asset_media_id` / `asset_url` / `done_at` / `done_by` / `step_key` + constraints, functions `post_items_path_guard` / `post_step_blockers` / `project_progress` (new body), indexes, trigger (`20261127000700`). Log downloaded from the job-logs endpoint (`/actions/jobs/141146884969/logs` — the run-logs endpoint 404s for this fresh run; the job endpoint 302s to the blob) and parsed. Owner action: apply `20261127000700` to production by hand, then dispatch the drift check. Gmail failure mail 16:56:19 CST.
- **Queue now TWO**: #831 (base 28 behind, was 25; green on CI + mobile-audit, re-verified this run), #784 PAUSED (base 66 behind, was 63; green, re-verified this run).
- **Main CI on the new HEAD `6892105` IN PROGRESS at run end** (checks/database in progress; sbom success; secret scan success; Supabase Preview failure = standing) — next run confirms.
- Nightly e2e: no new run (15th, 46144406947, 26 tests still latest); #731 open, 32 comments; #849 open, 0 comments.
- Gmail: newest 16:56:19 CST (drift failure mail for `6892105`); no new GitGuardian mail since Nov 25.
- Migrations on main: 172 files, newest `20261127000700_finishing_path.sql`; production matches main through `20261127000520` (drift green on `13415c8e`); staging still through `20261126000100`, #837 + #855 + #856 sets unverified on staging.

## This PR

Prose-only STATE.md sync (handoff item 1 + item 2 migration applies + drift bullet to red + mobile-audit bullet to resolved). No RULES, route, table or function text changed, so `sync-intel` and `bible` are no-ops by construction. Built through the Git data API (worktree git/npm blocked as on the last thirty runs); the PR's own CI is the verification.
