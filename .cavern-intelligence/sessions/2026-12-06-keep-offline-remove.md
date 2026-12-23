# 2026-12-06 — remove a kept offline copy

`KeepOffline` shows a Remove link once a project is kept; after a confirm it calls `forgetKept`, which now also clears the account's On set day copy (`clearSnapshot`). Scripts stay in the editor's own store and the service worker's pages stay (shared app files). Verified: vitest `lib/offline`, `lib/studio/onset`, typecheck, eslint. Not verified: pressing it in a browser.
