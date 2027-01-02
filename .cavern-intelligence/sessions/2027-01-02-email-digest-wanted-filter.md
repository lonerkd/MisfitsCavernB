# 2027-01-02 — the email worker asks only for what the summary would hold (3.53)

The daily email summary's worker (`internal.email_digest_release`) asked for anyone with an unread notification from the last day that was not yet emailed. The app then dropped the kinds the person switched off and the projects they muted and answered "nothing new", so a person whose only unread things were of that sort was asked for up to twelve times in their hour (the leftover named in `2027-01-01-email-digest-review.md`).

Migration `20270102080000_email_digest_wanted_filter` (additive, for the upgrades lane to apply; not applied here): `internal.notification_wanted(prefs, type, project)`, an invoker function with no grants and the SQL twin of `notificationWanted` in `lib/notifications/prefs.ts` (replies and jobs on unless stored false, product off unless stored true, a per-kind switch stored false, a muted project; an always-on kind is never filtered; anything it cannot read counts as wanted so the app still decides), and the worker re-created with one more condition. No new job, no app change.

Tests (`tests/integration/notification-email.test.ts`, 11 pass on the local stack): the function agrees with the app for every kind, every switch and a muted project (14 pref shapes, 22 kinds, 3 project cases); the worker does not ask for a person whose only unread notification is a switched-off kind or from a muted project, does ask when a wanted one sits beside it, and still asks for an always-on kind from a muted project. The first worker test of the new group clears Sam's emailed stamps, since the sender's test before it leaves one inside the 20 hours.

Also: the 3.52 line "Left: crew confirmed per role" was stale (built 2027-01-01, `20270101110000`) and is struck through.

Verified: `npx vitest run -c vitest.integration.config.ts tests/integration/notification-email.test.ts` 11 passed after `db:reset`; `schema.fingerprint` regenerated (two function bodies, one new); `database.types.ts` unchanged. Nothing on screen changes.
