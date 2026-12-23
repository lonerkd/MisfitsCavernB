# Sweep 2026-11-28 12:54 CST — STATE sync (drift green on f6c46c94, #835 rebased)

Hourly sweep. HEAD `f6c46c94` (unchanged since the 11:54 run). Main CI green on
`f6c46c94` (checks/database/sbom/history/changes success; Supabase Preview
failure = standing).

## What this PR does

- Syncs Resume-here item 1: #851 merged, main CI green on `f6c46c94`, drift
  GREEN (dispatch run 46178153677, 12:52 CST) after the owner applied the
  #837 migrations to production, #835 rebased onto `f6c46c94` (head
  `4398bc4e`, base 0 behind), #831 base 19 behind, #784 base 57 behind,
  Gmail newest 12:00:43 CST.
- Updates the migration line (item 2): production alone now matches `main`
  through `20261127000520`; staging still through `20261126000100`
  (unverified for the #837 set).
- Updates the Known-issues drift bullet: green on the dispatch run, the
  11:59 CST push red superseded.

## Findings recorded (no code change)

- **✅ Drift GREEN — the 11:59 CST red is resolved.** Dispatch run
  46178153677 (12:52 CST, on `f6c46c94`, success): the owner applied
  `20261127000500`/`510`/`520` to production by hand after push run
  46173350989 failed. The drift-red fingerprint (push 46173350989) retires;
  the Gmail failure mail for it (11:59:55 CST) is superseded.
- **✅ Main CI GREEN on `f6c46c94`** (CI run 46174211187, push, 12:08 CST)
  — resolves the in-progress item the 11:54 run left open.
- **#835 rebased onto the new HEAD** — new head `4398bc4e` (12:54 CST),
  base `f6c46c94`, 0 behind (was 14). CI + mobile-audit in progress at run
  end; gate/risk/conventional/GitGuardian/Vercel success on the new head.
  Still risk/high — RULES 11 review gates the merge (no API review
  recorded). Merge is the session's call.
- **#831 still open** (head `3f5fdd6c`, base 19 behind main, was 18;
  checks re-verified green this run; mobile-audit PASSED run 46088739634;
  Vercel preview DEPLOYED). Merge is the pooling session's call; the branch
  needs main merged in first. **#784 PAUSED** (base 57 behind, was 56).
- **Nightly e2e:** no new run — the fifteenth (run 46144406947, 26 tests)
  is still the latest; **#731 open, 32 comments**, unchanged. **#849 open,
  0 comments**, unchanged.
- **BACKLOG.md, backlog-detail.md and `.perch/mcp.json` unchanged**
  (blob SHAs `541ee405…`, `e9dc2b0a…`, `7a03977e…`). Migrations on main:
  166 files, newest `20261127000520`.
- **Gmail:** newest 12:00:43 CST (#851 risk + Vercel); no new failure mail;
  no GitGuardian mail since Nov 25.
- **Observation only:** one more issue_comment-triggered Claude review run
  on main at ~12:54 CST (46178374744 success) completed with no review
  recorded on any open PR — same pattern, no action.

## Verification

Prose-only change; built through the Git data API (no local git/npm —
worktree git/npm tripped an execution-risk check on the last twenty-six
runs). The PR's own CI is the verification. `check-state-facts` invariant
checked locally in the edit script (first `match \`main\`` line yields
`20261126000100`, the staging truth).
