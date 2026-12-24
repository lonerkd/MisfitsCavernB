# 2026-12-24: the find-bar finding waits on #1502

BACKLOG 3.33's find-bar finding now names its gate: PR #1502 (another lane) moves two capture-phase `input` listeners to the bubble phase, which may be the cause of the lost field. After it merges, rerun `editor-find-cast.spec.ts` 16 times at 4 workers before any find-bar change. Not started. `island-call` stays with draft #1496.

Verified: `node scripts/sync-intel.js` regenerated the backlog index and `--check` passes. Notes only, no screen.
