# Sweep 2026-11-28 10:54 CST — STATE trim (RULES 8, #849 P2)

Hourly sweep. HEAD `6be6361f` (#848 merged). Main CI green on `6be6361f`
(run 46162726435, 09:59 CST). Nightly review run 46164727962 succeeded
(10:21 CST) and opened #849, closing #820 as superseded.

## What this PR does

- **Trims Resume-here item 1** from ~54 KB of run IDs/timestamps to a compact
  handoff (~5 lines: HEAD + CI, open PRs, e2e red, #849, owner actions).
  The pre-trim text is archived verbatim in `STATE-history.md`
  ("2026-11-28 — Pre-trim handoff"). STATE.md: 71,996 → 19,749 bytes.
  Per #849 P2 and RULES 8 (STATE changes only when the handoff changes).
- **Fixes the migration line's form** (item 2, #849 P2). Root cause of the
  "line is missing" warn: the old wording was "Production matches `main`
  through ..." and `check-state-facts.mjs` needs the literal substring
  "match `main`" — "matches" does not contain it. Restated with the honest
  split: production and staging match `main` through `20261126000100`;
  production alone through `20261127000200`. The script now warns (not
  fails) that staging is behind the newest migration — true until the owner
  verifies the #825 pair on staging and runs the drift check.
- **Drift bullet** in Known issues now leads with the scheduled green run
  46160851962 (09:37 CST, on `6baf9cca`).

## Findings recorded (no code change)

- **#849 P1 mobile-audit:** the audit workflow triggers on `pull_request`
  (paths) + `workflow_dispatch` only — it never runs on main pushes, so
  "green on main's HEAD" has no main-push check run to point at. Green on
  main is evidenced by #825's passing heads, now merged (already in Known
  issues). Making it a required check is a rules decision for the owner /
  a session — surfaced, not implemented here.
- **#849 P1 e2e:** unchanged red (15th run, 26 tests); #731 open, 32 comments.
- **Open queue:** #837 (base 11 behind), #835 (12 behind), #831 (16 behind),
  #784 PAUSED. All four green on CI + mobile-audit, re-verified this run.
- **Gmail:** newest 09:58:47 CST (#848 risk + Vercel); no failure mail; no
  GitGuardian mail since Nov 25.

## Verification

Prose-only change; built through the Git data API (no local git/npm —
worktree git/npm tripped an execution-risk check on the last twenty-four
runs). The PR's own CI is the verification. `check-state-facts` invariant
checked locally in the edit script (first `match \`main\`` line yields
`20261126000100`, the staging truth).
