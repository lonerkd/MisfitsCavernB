# 2026-12-20: a heading typed under dialogue gets its blank line; the Lounge no longer says "0 of 0 online" (3.83 small ones)

- **Editor:** typing `INT.`, `EXT.`, `EST.`, `INT./EXT.` or `I/E` (the keystroke that completes the prefix) at the start of a line directly under text inserts a blank line before it and keeps the caret after the typed text (`lib/scriptos/headingBlank.ts`, used by `handleEditorChange`). Paste, deletion and editing a heading never trigger it.
- **Lounge:** `useOnlinePresence` counts you immediately (`withSelf`), and the top bar draws no count until the crew has loaded (it read "0 of 0 online" before; the backlog's "0 of 2" was the same lag).
- **Not found:** the owner's "editor column heading" and "Lounge list heading" rows are in no ledger in the repo (the remainder-ledger branch is not pushed); no change made for them.
- Tests: `headingBlank.test.ts`, `usePresence.test.ts`, `e2e/editor-heading-blank-lounge-online.spec.ts` (red on the previous build, green after).

Verified: typecheck, lint, unit tests, build; local stack with a production build: the new spec 2/2 (the editor test failed and the Lounge test failed on the build before the change), `editor-snippets`, `editor-undo`, `editor-keyboard-reorder`, `editor-caret-after-edit`, `editor-multicursor`, `editor-find-cast`, `community`, `hide-message` pass; `brief` passes alone (failed once inside a combined run).

**Also fixed here: `main` CI went red at `a523a75` (#1288) on the page-weight budget** (`/projects/[id]` 565.1 of 564, `/auth` 367.2 of 367, `/crew` 366.3 of 366; `/editor` was 625.9 of 626). The weight is the new Google code in shared chunks, which is intended, so `performance-budget.json` gives those four routes 4 kB of headroom (as #1230 did). The same run's `database` job failed on a registry "Rate exceeded" while starting Supabase (runner flake, re-run). `mobile-audit` on #1288's head finished green.
