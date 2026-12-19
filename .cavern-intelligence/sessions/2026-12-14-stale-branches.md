# 2026-12-14 — Stale branches compared by content

Owner asked for the stale branches to be compared with `git cherry`. 37 remote branches (besides `main`).

**Pitfall first.** The container's clone was shallow: `git cherry origin/main <branch>` reported 1,300+ unique commits on every branch. After `git fetch --unshallow` the counts are real (1 to 37 ahead), but `git cherry` still marks a squash-merged branch's commits as unique (the squash has a different patch id). So each branch was also compared by content: the share of its added lines (25+ characters) present in the same file on `origin/main`, plus its PR state and whether its commit subject is on `main` under another number.

**Result.** 30 branches have their work on `main` (88–100% of added lines present; the rest is generated inventory lines or later rewrites) and are safe for the owner to delete: the `d1-`, `d2-`, `d3-`, `d4-`, `d5-` and `wf1-` families (their last versions landed), the `scriptos-370-*` family (#1125 and others), `design-wave2-primitives` (#1090), `dc-slice1-tint-bug` (#938), `jobs-j4` (#1045), `projects-header` (#1085), `scene-pages` (#1046), `notif-switches` (#1144), `settings-island-dials` (#1199), `audit-small-fixes` (#1037) and `project-thread-u6cdev` (its test fix, badge and `finally`, is on `main`). Five branches are open PRs (#1181, #1171, #1168, #1160, #1159): live work, not residue, which answers the nightly review's worry about `m20gop` and `mxf-probe` (their unlanded files are the PRs). One is the owner's call: `cavern-offline`.

The full list with names is in `backlog-detail.md` §1. Nothing was deleted (a cloud session cannot).

Verified: `git cherry`, per-file blob comparison and added-line coverage against a full clone of `origin/main`, PR state from the API. Not verified: that each deleted branch carries nothing the owner wants kept beyond what the diff shows (the check is by content; a branch note outside the repo would not show).
