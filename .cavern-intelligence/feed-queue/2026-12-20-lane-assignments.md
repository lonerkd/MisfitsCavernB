# Dec 20 lane assignments (Peter's opening messages)

Source: the first messages of two cloud sessions, both created 2026-12-20 ~07:54 UTC, typed by Peter. They are task assignments, not product specs; saved because they are the only record of the scope and the "do not touch" lines. Status checked 2026-12-25.

## "Brief Slice 4 / Brain merge" (session_01BBGjoyJD43Fg1pHaU41Rmn)

> Peter: MAIN kingsavyt + Cavern Intelligence. Finish fully verified live, no slice, no Duet. First verify #1282 and #1283 are merged/live (they appeared merged). Then fix and merge #1285 Brief Slice 4 / Brain (branch claude/brief-slice-4), including failing checks, full relevant tests/e2e, merge to main, and verify live. Do not touch branches assigned to parallel sessions: gifted-edison, editor-budget, ad-past-due-and-draft-timing, or the remainder-ledger work. Rebase/resolve conflicts as needed. Report done/not done with PR, merge commit, checks, and live verification. Stop and report if blocked; do not do a partial slice.

Status: **built.** #1285 merged 2026-12-20 08:20 UTC. Later messages in that session (also Peter's): a migration-version clash between #1285 and #1287 (both used `20261220110000`) was to be renumbered and proven on a fresh database; "Done accepted for #1282/#1283/#1285; drift secret is Peter's, skip it"; finish draft PR #1216 and the migrations production lacked (`20261219150100`, `20261219170000`; staging also `150000`, `180000`). #1216 is still a draft held for the owner (STATE.md).

## "Kingsavyt and Cavern Intelligence completion" (session_01BBGjoy5jTqZjzVrVbfqhxZ)

> Peter: MAIN kingsavyt + Cavern Intelligence. Finish fully verified live, no slice, no Duet. Take the remaining ledger after pending branches: e2e full green for #1091, Brief 2/5, and Production/Jobs/Game/Admin remainder ledger. Find the ledger in the repo/docs/issues, complete every remaining item in your scope, run full tests/e2e until green, open PR(s), merge to main, and verify live. Coordinate around parallel sessions on #1285/brief-slice-4, gifted-edison, editor-budget, and ad-past-due-and-draft-timing - do not touch those branches; rebase/resolve conflicts as needed and re-check main before merging. Report done/not done item by item with PRs, merge commits, checks, and live verification. Stop and report if blocked; do not do a partial slice.

Status: **partly built, rest unknown.** Its e2e fix landed as #1294 (stripboard drag, Pocket capture), merged 2026-12-20. The Production/Jobs/Game/Admin remainder ledger is not named in the repo by that title; a later PC session ("Jobs/Admin/Game slice completion") owned it. Check `backlog-detail.md` before treating any of it as open.
