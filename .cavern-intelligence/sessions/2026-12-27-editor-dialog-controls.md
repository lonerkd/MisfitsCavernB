# Session - 2026-12-27: editor dialogs and panels on the shared controls (BACKLOG 3.73)

DiffModal (mode, kind filter, review and context toggles, accept/reject), CompareVersions (version select), the tag bar, find/replace and go-to, cut-note markers, share link, reading corrections, and the scene-number lock moved from raw buttons, inputs and selects to `Button`, `IconButton`, `Input` and `Select`. Toggles now carry `aria-pressed`; icon-only controls got labels. Baseline shrank by 29 controls. Left raw on purpose: scene-reference thumbnails, the character-bible row, MergeChunks radios, the unchanged-lines disclosure.

**Verified:** typecheck, lint, 406 unit tests; e2e compare-versions, editor-find-cast and breakdown pass on a production build against the local stack. `editor-offline-parts` fails locally on unmodified main too (a panel error after reconnect), so it is not from this change.
