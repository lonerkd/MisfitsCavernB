# 2027-01-02 — the owner's Today finds a day's call sheet by the day's record (3.18, shoot days)

The owner's Home (`getOwnerData`, `getUnackedSheets`, and the pure `withScheduledDays`, `unackedSheets`) paired a shoot day with its call sheet by `(project, day number)`. They now pair by the day's record: `shoot_days.id` against `call_sheets.shoot_day_id`, the link the film graph keeps, with the number kept only as the fallback for a row that carries no link (an old row, a test). The queries select `id` and `shoot_day_id`, find the sheets of the days ahead by `shoot_day_id.in.(…)`, and read a sheet's own day by `id`. A sheet never rides on another day that happens to hold its old number. No migration. An issued sheet's number is frozen, so the visible effect today is nil; this removes the last number pairing on the owner's Home so a later renumbering rule cannot mis-date a sheet.

`lib/today/owner.test.ts` (three new cases: renumbered day, a link that points elsewhere, a row with no link), `lib/supabase/today.test.ts` (the queries ask by id), and `tests/integration/owner-unacked-by-link.test.ts` on the local database.

Left in 3.18's shoot-day move: the Studio's On set, call sheets, breakdown, money, production report and continuity views (`lib/studio/onset.ts` still pairs by number); finance and casting files wait for their open PRs.
