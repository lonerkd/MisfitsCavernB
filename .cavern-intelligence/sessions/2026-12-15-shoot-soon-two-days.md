# 2026-12-15 — The shoot-soon permit notice names a second day on the same date and place

`internal.notify_shoot_soon_permits()` (`20261123000300`) took one row per (project, location, date), so a split day or a night shoot after a day shoot at the same place never got its own notice. Migration `20261215120000_notice_shoot_soon_two_days.sql` redefines only the function: one row per shoot day, and the `context_notices` key stays `<location>:<date>` for the earliest day of that date (what production already holds, so nothing already sent goes out again) and becomes `<location>:<date>:<day number>` for a later day. No table, grant or cron change.

Persona test (`tests/integration/notice-shoot-soon.test.ts`): a day 3 at DOCK on day 1's date is named once, running again adds nothing, and day 1's notice is not repeated. It fails against the old function (3 expected, 2 got) and passes against the new one, on the local stack.

Verified: the integration file (6 passed) on a local stack after `db:reset`; the new case failed on the old function; `db:drift -- --update` regenerated the fingerprint. To do after merge: apply the exact file to production then staging, dispatch `production-drift.yml`, update STATE item 2.
