# 2026-12-06 — refused offline changes: zero-row detection and a list

- A queued PATCH or DELETE is now sent with `Prefer: return=representation` (`sendHeaders`), and an empty answer is judged refused ("Nothing was changed: the item was removed, or you can no longer change it"), so a change to a row that is gone no longer looks sent.
- Settings › Offline changes (`components/settings/OfflineChanges.tsx`, shown only when something waits or was refused) lists the changes waiting and each refused one with its table, reason and time, with Dismiss.
- Verified: vitest (`lib/offline`, `components/settings`), typecheck, eslint. Not verified: a real offline-then-online round trip in a browser (local stack).
- Left: RPC saves and the browser spec (BACKLOG 4.13).
