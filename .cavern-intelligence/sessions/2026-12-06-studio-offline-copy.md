# Studio lists open offline from a saved copy (2026-12-06)

BACKLOG 4.13's biggest left item: Studio views other than On set came up empty without signal. `useLiveRows` (every Studio list) now saves each successful load to this device (`lib/studio/live-cache.ts`, keyed by account, table and project; a list over 300 KB is not kept) and, when the first load fails because the connection is down (not when the database refuses), shows that copy as ready rows and marks it stale. `StaleCopyBanner` at the top of Production says so ("this is the copy saved on this device from 3:12 PM; changes are saved once you are back online"). Signing out (Settings, the command palette) drops the account's copies. No migration.

Not built: queuing writes made offline (On set still has its own queue), and a browser spec for a Studio view opened offline (the hook is covered in `live.test.tsx`, the cache in `live-cache.test.ts`).
