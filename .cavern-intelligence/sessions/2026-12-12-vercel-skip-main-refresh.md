# 2026-12-12 — Vercel skips a push that only brings main in

**Why.** The free plan's 100 deployments a day ran out by 10:51 UTC: 100 in about six hours, all `misfits-cavern-b`, 17
production and 83 previews from parallel threads. The skip rule (`scripts/vercel-ignore.sh`, 2026-11-18) was already in place
and skipped 9. Replaying the day against the repository showed where the rest went: of the 41 preview rebuilds whose previous
deployment is known, **19 changed nothing the branch adds**. Two kinds: a "merge main into the branch" refresh, whose diff since
the last deployment is all of main's changes; and a rebase (force-push), after which the previous deployment's commit is not in
Vercel's shallow clone, so the script could not tell and built. Another 33 were a branch's first push, several of them the same
work under a new name (`…-pr`, `-v2`, `-v3`, `-v4`), and one commit was pushed to two branches.

**What changed.** The owner kept Hobby until launch and chose the skip rule plus fewer pushes.
- `scripts/vercel-ignore.sh`: a branch builds only when an app file changed since its last deployment **and still differs from
  main** (the branch's own diff from its fork point, or from main's tip when the shallow history does not reach the fork, which
  can only build more). Main (60 commits) and a missing previous deployment are fetched from the public repository
  (`VERCEL_GIT_REPO_OWNER`/`SLUG`, else `origin`; about a second); a full clone is never made shallow. It prints why it built or
  skipped. Production is unchanged: it builds when an app file changed since the last production deployment.
- `RULES.md` 9: a redo is a push to the same branch, never a new branch; fix-ups go up together.
- Docs: `tools-and-access.md` §7 (said "`main` always builds", stale since 2026-11-18), BACKLOG §1's Vercel item.

**Reviewed (RULES 11; the risk bot rated the PR high).** The `code-review` skill on the diff found six nits, all fixed: a
revert of the branch's own change (or a new file deleted) was skipped and left a stale preview, so the files the branch changed
as last deployed now count as its own (`merge-base(main, previous)` to previous; the previous commit is fetched 60 deep so the
fork point is reachable); an empty array under `set -u` broke on bash before 4.4; two tests passed without reaching the code they
were named for (the merge test now leaves the branch's line untouched, the rebase test moves main first); the new cases shared a
branch and now each start their own; the backlog quoted the rule wrongly. Mutating the script (dropping the deployed-own files,
or dropping the main intersection) fails three of the new tests.

**Left as is.** A merge of main whose changes interact with the branch's files without touching them is not previewed; the
production build after the squash-merge is the integrated one. When the deployed commit's fork point cannot be reached even after
the fetch, a revert is judged as before (skipped).

Verified: `npx vitest run scripts/vercel-ignore.test.mjs` (16 tests; 5 new ones run against a bare repository on disk: a
refresh merge skips and the next own change builds, a clean merge into a file the branch also changes builds, a revert builds,
a previous deployment missing from the clone is fetched and a rebase after main moved skips, no repository reachable builds). Replayed all 41
of today's preview rebuilds with a known previous deployment in a Vercel-like shallow clone (depth 10, the branch commit only)
fetching from GitHub: 19 skip, 22 build. Among them: the rebased
`scriptos-s4-long-script` push, the `m20gop` and `is2r7q` main refreshes and production `ba0b549` skip; `43dxlo` (editor page) and
`run-d-next-press` (`lib/os/board.ts`) build. Not verified: on Vercel itself, which shows the script's line in the build log of
the first push after this merges.
