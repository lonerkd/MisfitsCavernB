# 2026-11-28 15:54 CST sweep — STATE sync (#859)

## What this run found

- **#855 MERGED** (feat(casting) 4.15 slice 2; squash `847fe26c`, 15:58 CST; merged by lonerkd mid-run — the first `list_commits` of this run still showed `32ca270f` as HEAD, and the branch ref moved while the run was checking). No API review recorded; the gate check passed on its head. backlog-detail.md 4.15 updated (blob `82739b4b`, 166,670 bytes).
- **Main CI GREEN on `32ca270f`** (CI run 46189672568, push, 15:04 CST) — resolves the in-progress item the 14:54 run left open.
- **Drift RED then GREEN on the #855 merge**: push run 46194299402 failed 15:58 CST (the `20261127000300`/`310` casting set not yet in production — `casting_audition_days` / `casting_audition_slots` / `casting_candidate_photos`); dispatch run 46194467229 green 16:01 CST (3329 objects) after the owner/session applied the two migrations by hand. Log parsed from jobs 141131919538 / 141132443232. Red retired.
- **#856 rebased** onto the new main (head `baa463c`, base `32ca270`, 1 behind; CI + mobile-audit green). **#857 unchanged** (head `e8c24d4`, mobile-audit FAILED run 46187423333 — already surfaced, owning session's fix).
- **Queue now FOUR**: #856, #857, #831 (base 25 behind), #784 PAUSED (base 63 behind).
- **Main CI on the new HEAD `847fe26c` in progress at run end** (checks in progress; database/sbom success; secret scan success; Supabase Preview failure = standing) — next run confirms.
- Nightly e2e: no new run (15th, 46144406947, 26 tests still latest); #731 open, 32 comments; #849 open, 0 comments.
- Gmail: newest 15:03:50 CST (#858 risk + Vercel comment); no new failure mail since the 14:44:46 CST #857 audit mail; no new GitGuardian mail since Nov 25.
- Migrations on main: 168 files, newest `20261127000520`; production matches main through it (drift green); staging still through `20261126000100`, #837 + #855 sets unverified on staging.

## Cross-check note

This run caught the repo's stale-snapshot behaviour twice: the first `list_commits` showed HEAD `32ca270f` while the branch ref had already moved to `847fe26c`, and the `/contents` migrations listing (168 files) disagreed with the git-tree walk of `32ca270f` (166 files) until the ref move explained it. The git-tree walk of the actual commit is the ground truth for file presence; the contents API follows the branch ref.

## This PR

Prose-only STATE.md sync (handoff item 1 + item 2 migration apply + drift bullet). No RULES, route, table or function text changed, so `sync-intel` and `bible` are no-ops by construction. Built through the Git data API (worktree git/npm blocked as on the last twenty-nine runs); the PR's own CI is the verification.
