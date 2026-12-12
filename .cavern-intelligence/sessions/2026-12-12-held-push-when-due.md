# 2026-12-12 — The held-push worker asks only once quiet hours are over (3.55)

Owner Dec 12: "up to u on the rest… then cont w work". 3.55 found that
`internal.push_release_held()` posted `{release_for}` every 5 minutes for
every person with a push held for quiet hours: about 96 calls to the app per
person per night, each answered "still quiet" (RULES 9: function invocations
are budget).

## Shipped
- Migration `20261212000700_push_release_held_when_due.sql`:
  `internal.in_quiet_hours(prefs jsonb, at timestamptz)` (invoker, no grants),
  the SQL twin of `lib/notifications/quiet.ts`; the worker skips anyone it
  says is still quiet. About one call per person per night now.
- **Decided:** no `release_after` column as the backlog line suggested. A
  stored time goes stale when the person changes their quiet hours; reading
  the prefs each run cannot. The SQL is only a pre-filter: anything it cannot
  read the way the app does (off, not HH:MM, start = end, a zone that is not
  an IANA name or UTC, an error) counts as not quiet, so the worker asks as
  before and `releaseHeld` decides.
- Tests (`push.test.ts`, 15 passed locally): inside the window nothing is
  queued, after it one `release_for`; off or unreadable windows still ask; and
  the SQL and `inQuietHours` agree for four windows (two across midnight) in
  four zones (Chatham's :45 offset included) at 48 times each.
- `quiet.ts` says to change both together.

## For the owner
Paste `20261212000700` into the SQL editor, production then staging, then
dispatch the drift check.
