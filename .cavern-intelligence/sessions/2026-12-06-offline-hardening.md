# 2026-12-06 — offline: per-account On set copy, no reload offline

- On set's last-seen day and its queue of unsent changes were keyed by project only, so on a shared device another signed-in account could open that day offline and, worse, replay the other person's queued writes as itself. Both are now keyed `userId:projectId` (`onSetScope` in `lib/studio/onset-offline.ts`; On set and Keep offline use it). A copy made before this sits under the old key and is never read, so a queue that was waiting on a device at the deploy is dropped; accepted, the feature is days old.
- The chunk-load healer (`lib/errors/chunkReload.ts`) no longer reloads while `navigator.onLine` is false: a reload cannot fetch the new build and loses typing not yet saved.
- Verified: vitest over `lib/studio`, `lib/offline`, `lib/errors` (558 pass), typecheck, eslint. Not verified: a real offline reload on a device.
