# 2026-12-25: the PR gate reads git in two calls, not one per file (BACKLOG 3.40)

`scripts/pr-gate.mjs` spawned `git diff` per changed file and `git show` per css/ts file and test. `contextFromGit` now takes the added lines from one `git diff` (`addedByPath`) and file bodies from one `git cat-file --batch` (`showMany`). A replay of #1601 on Windows went from 4m19s to 5s with identical output; replays of three more commits gave identical output. `scripts/pr-gate.test.mjs` (contextFromGit scenario) still passes the same path through.
Left in 3.40 (owner or budget): the autonomous reviewer workflow and making `claude-review` required (it is blocked by 3.84's `pull_request_target` choice); the PR-level browser job is not built, since RULES 9 says add no job without removing one.
