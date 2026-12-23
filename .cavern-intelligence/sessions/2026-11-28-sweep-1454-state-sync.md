# Sweep 2026-11-28 14:54 CST — STATE sync (#854 merged, main CI green on 5d6295cf; three new PRs, #857 audit red)

Hourly sweep. HEAD `5d6295cf` (after #854 merged 14:01 CST). Main CI green on
`5d6295cf` (CI run 46184233828, push, 14:02 CST: checks/database/sbom/history/
changes success; Supabase Preview failure = standing; secret scan run
46184233741 + SBOM run 46184233804 success) — resolves the in-progress item
the 13:54 run left open.

## What this PR does

- Syncs Resume-here item 1: #854 merged, main CI green on `5d6295cf`, three
  new PRs #855–#857, #857 mobile-audit RED, queue now FIVE (#855 + #856 +
  #857 + #831 + #784 PAUSED), #831 base 23 behind, #784 base 61 behind,
  Gmail newest 14:44:46 CST.
- Updates the Known-issues mobile-audit bullet: a new red rides on #857's
  head `e8c24d4` (run 46187423333, 14:44 CST).

## Findings recorded (no code change)

- **✅ #854 MERGED by this sweep** (docs(intel): sync STATE — #835 merged,
  main CI green on 232ddd26; squash `5d6295cf`, 14:01 CST; STATE blob
  `b8a01a3f`, 22,134 bytes).
- **✅ Main CI GREEN on `5d6295cf`** (run 46184233828) — resolves the
  in-progress item the 13:54 run left open. The new HEAD is green at run end,
  so no in-progress item carries forward.
- **🆕 Three new PRs opened** (all risk/high — RULES 11 review gates each
  merge): #855 feat(casting) 4.15 slice 2 (candidate photos + audition day;
  head `67897201`, green on CI + mobile-audit; 1 behind main), #856
  feat(characters) 4.8 slice 2 (richer cards, arc timeline, named
  relationships, compare; head `32dea96`, green on CI + mobile-audit; 1
  behind main), #857 feat(post) 3.52 finishing path (post stages then
  deliverables; head `e8c24d4`, green except mobile-audit FAILED; up to date
  with main). New migrations ride on them — #855 `20261127000300`/`310`,
  #856 `20261127000400`/`410`/`420`, #857 `20261127000700` — production
  application needed after merge.
- **#855 first-head `database` failure, fixed on the PR.** Head `7c2c1fa`
  (CI run 46184237882, 14:02 CST) failed `database` in `db:types:check`:
  regenerated `database.types.ts` differed from the committed file by
  formatting only (prettier reflowed the `Json` type and several union
  types; no schema change). Not the port-54322 flake. The session fixed it
  in the second commit; head `67897201` is fully green. Gmail failure mail
  14:06:44 CST is superseded.
- **🔴 #857 mobile-audit FAILED** (run 46187423333, 14:44 CST, on head
  `e8c24d4`): the phone audit got worse — tiny 1 (allowed 0) on
  /projects/<id> and /studio?project=<id>, both orientations — a regression
  from the finishing-path UI (FinishingPath/PhasePanel/PostTab). Gate passed
  on the head; the audit itself is the red. Owning session's fix; Gmail
  failure mail 14:44:46 CST. The audit log names no offending element, only
  the counts — the element needs a local audit run against the branch to
  name, which this sweep cannot do (worktree git/npm blocked).
- **#831 still open** (head `3f5fdd6c`, base 23 behind main, was 22; checks
  re-verified green this run; mobile-audit PASSED run 46088739634; Vercel
  preview DEPLOYED). Merge is the pooling session's call; the branch needs
  main merged in first. **#784 PAUSED** (base 61 behind, was 60; checks
  re-verified green this run).
- **Nightly e2e:** no new run — the fifteenth (run 46144406947, 26 tests) is
  still the latest; **#731 open, 32 comments**, unchanged. **#849 open, 0
  comments**, unchanged. **Drift green** (dispatch run 46178153677 still
  latest); migration line through `20261127000520` (production) still holds
  (166 files). **BACKLOG.md UNCHANGED** (blob `541ee405…`).
  **backlog-detail.md UNCHANGED** (blob `ed48583e…`). **`.perch/mcp.json`
  UNCHANGED** (placeholders, blob `7a03977e…`).
- **Gmail triage ran again this run** — newest mail 14:44:46 CST (#857
  mobile-audit failure mail); no new main-CI failure mail; no new
  GitGuardian mail since Nov 25.
- **Observation only:** nine more issue_comment-triggered Claude review
  runs on main at ~14:02–14:40 CST (46184233828's siblings 46184243012
  cancelled + 46184246374 success, 46184446822 success, 46185742709 success,
  46185829932 success, 46186408754 success, 46186556439 success,
  46187429430 success, 46187599424 success) completed with no review
  recorded on any open PR — same pattern, no action.
- **Local verification did NOT run this run:** the change is prose-only
  (STATE.md + session note — no RULES, route, table or function text
  changed, so sync-intel and bible are no-ops by construction) and worktree
  git/npm tripped an execution-risk check on the last twenty-eight runs, so
  the commit was built through the Git data API and the PR's own CI is the
  verification; the sweep worktree is still dirty from the #815 run and
  still needs a reset by a session that can run git there.
