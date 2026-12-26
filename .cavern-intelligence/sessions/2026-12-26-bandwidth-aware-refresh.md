# Session - 2026-12-26: Data Saver holds the quiet refresh of kept projects (BACKLOG 4.13)

`lib/offline/bandwidth.ts` (`holdBackgroundWork`) reads `navigator.connection` (Data Saver, or `2g` / `slow-2g`); `KeptRefresher` no longer re-fetches stale kept projects in the background then, and tries again on a later visit. Anything the person asks for (saves, Keep offline, opening a page) is never held; browsers with no hint hold nothing. The script co-writing sync is untouched.

**Verified:** typecheck, lint, the helper's test and a `KeptRefresher` test (Data Saver does not start the refresh, a normal link does). Not looked at on a real phone with Data Saver on. **Left (S):** the same hold for automatic retries of large uploads.
