# 2027-01-01 — what quiet hours held goes out at the hour the person reads (3.53)

The send-time slice of BACKLOG 3.53, with no migration. Just after quiet hours end, the held batch waits for the first hour the person usually opens notifications (their own `read_at`, in their own zone, ten reads or more, the same learning pacing uses), at most two hours (`RELEASE_WAIT_MAX_MIN`), and goes at once when no reading hour comes inside that wait, when there are too few reads, or when the person turns it off. Settings › Notifications › Send when I usually read, under the quiet-hours times, on by default (`notification_prefs.reading_hour`).

The backlog had this down as needing a new `pg_cron` worker. It does not: the five-minute held-push worker (`internal.push_release_held`) already asks the app for everyone with held rows outside quiet hours, and `releaseHeld` (`lib/push/dispatch.ts`) now answers "reading-hour" until it is time. Cost: up to 24 extra asks per person on a morning they have held pushes and a later reading hour; the read of `read_at` only runs inside the two hours after the end.

No double send: the release claims its rows before sending (one update that stamps `pushed_at` only where it is still empty, returning what it stamped); a second, overlapping release finds nothing. When nothing reaches a device the rows are handed back (`pushed_at` cleared, `push_skipped = failed`), as before.

Tests: `lib/notifications/timing.test.ts` (the wait, its limit, too few reads, the switch, a zone), `lib/push/release.test.ts` (waits then sends; switched off sends at once; a claimed row is not sent twice; a failed send hands back).

Looked at: a production build against the local stack, Settings › Notifications at 1280 and 390 px, quiet hours on: the new row sits under the quiet-hours times, its hint names the end time, and turned off it says what waited goes at the end; `e2e/quiet-hours.spec.ts` (extended for the switch, stored and reloaded) and `e2e/digest-setting.spec.ts` pass. The browser was Chrome for Testing 161.0.8219.4 (Playwright's own revision) from Google's `storage.googleapis.com`, since `cdn.playwright.dev` is not reachable here.

Not verified: a real morning on a real phone.

Next: the email digest for people without push (additive migration).
