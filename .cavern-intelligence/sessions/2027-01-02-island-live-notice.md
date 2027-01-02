# 2027-01-02 — a live notification held on the island (4.1)

Wishlist 4.1's "temporary notification: add a hold time and an action". A notification that arrives while the person is in the suite, and that their switches and muted projects let through (the bell's own check, unchanged), is now held on the island for ten seconds (`NOTICE_HOLD_MS`) as a `notice` activity: its title, its first line, **Open** (the same open as a press in the bell: marks it read, then goes to its place) and **Dismiss**. A newer one takes the place of the older, and an old timer never drops the newer one. It is not held while the bell's list is open. It uses the island's existing activity layer at the lowest priority (`KIND_PRIORITY.notice`, already defined and unused until now), so a call, a recording or an upload is never pushed aside; the phone's pill shows only those three kinds, so the notice is a desktop dock thing, as the rest of the live layer is.

Code: `lib/island/noticeActivity.ts` (pure build, hold and release), wired in `components/shell/NotificationBell.tsx`'s live subscription. No migration.

Tests: `lib/island/noticeActivity.test.ts` (the controls, the hold time, a newer one replacing the older, Open and Dismiss), `e2e/island-live-notice.spec.ts` (a note written by the service role arrives live, is held with Open and Dismiss; Dismiss leaves it unread; Open goes to its place and marks it read).

Looked at: a production build against the local stack at 1280 px on Settings: the notice sits inside the island, title over its line, Open and Dismiss beside it.

Left: pausing the hold while the pointer is on the island.
