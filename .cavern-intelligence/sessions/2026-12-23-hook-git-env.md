# 2026-12-23: a push from a worktree wrote test commits into the real repository

Git gives hooks `GIT_DIR` in a linked worktree; the pre-push hook ran vitest with it, and a `pr-gate.test.mjs` case ran `git init` / `config` / `commit`, which landed on the branch being pushed (#1410, restored). The test now drops `GIT_*`, and the hook unsets git's local variables before the tests.

**Verified:** the new case failed before the fix; with `GIT_DIR` pointing at a decoy repository the file passes and the decoy stays empty.
