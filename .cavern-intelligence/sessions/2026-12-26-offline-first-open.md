# 2026-12-26: a page first opened offline (4.13)

The backlog queued "find what a never-visited route shows with no signal". It shows the service worker's own notice already (`public/sw.js`): "You're offline. This page hasn't been opened on this device yet. Reconnect and try again." with a Retry button, and a visited route opens from its kept copy. Nothing read as an error, so there was nothing to fix; what was missing was a spec. `e2e/offline-first-open.spec.ts` signs in, waits for the worker to control the page, goes offline, opens `/privacy` (never opened: the notice) and `/settings` (opened: no notice, the page).

Verified: the spec passed against a production build on the local stack; the notice looked at on a 393 px screen (centred, one Retry button). Not verified: a real phone, or a route that was kept but whose copy is old.
