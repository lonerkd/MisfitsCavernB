# 2026-12-09 - gaps refresh (STATE handoff, riding #1072)

Owner handed over the open gaps. Done from the API write path (local git/npm
verification is blocked on this VM by an execution-risk check on fresh
checkouts, so no code change was opened unverified):

- #1072 refreshed with `main` (`1615378`): its checks failure was the stale
  bible inventory, and STATE's migration line still claimed `20261205000800`.
- STATE handoff refreshed to 2026-12-09: main `1615378`, open queue
  #955/#1072/#1073 + Dependabot #1074-#1076, nightly e2e green Dec 7-9
  (#731 closed), production and staging through `20261207000900`
  (drift run 48406535105 green Dec 9).
- #1073 gate `not-run-claims` fixed in its body: CI `checks` + `database`
  on its head already build the DB from all migrations (incl.
  `20261207001000`) and run the integration suite, so the Verified line
  now says that; applying the migration after merge is still required.
- #955 checked against main: not superseded (main still hides the Projects
  title, no page-head test). Landing it needs a session that can verify
  locally; left open, conflicted, for that refresh.

Left: apply `20261207000500` (#1072) and `20261207001000` (#1073) to
production then staging after each merge, then dispatch drift and update
item 2. Copilot review quota exhausted (external, nothing to fix).
