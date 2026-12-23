# 2026-11-28 build session — STATE handoff after #855, #856, #857

Casting slice 2 (#855), characters slice 2 (#856) and the finishing path (#857) merged, each as its own solo PR with an independent
RULES 11 review (a fresh read-only reviewer; no security findings on any of the three; the correctness findings are fixed in the PR or
recorded in BACKLOG 3.52 / 4.8 / 4.15). All their migrations are applied to production, then staging, and the drift check is green on
`68921051` (dispatch run 46199260947).

STATE.md's handoff is rewritten for that: the migration line now reads through `20261127000700` on both projects, and the open work is
the film-graph slice still on the local `claude/batch-nov27` branch (migration `20261127000800`), #831, and #784 (paused).

Process notes worth keeping: a push through a pipe or `echo $?` hides a failed pre-push hook (check the remote head); a worktree with a
symlinked `node_modules` must not be `git add -A`'d (the symlink is a file the ignore pattern does not match); the generated types are
the generator's raw output and CI diffs them (do not run a formatter on them); a merge call takes the head's full SHA, never a guess.
