# 2026-12-19: wrap notes and old permits follow their links (3.79 step two)

**Why:** step one (#1231) gave records real links. Two tools still ignored them: Production reports filed wrap notes by day number only, so a note slipped to another day when the days renumbered, and copying an old permit into Paperwork matched its place by name even when the entry already linked one.

**What changed:** `lib/studio/daily-reports.ts`: `WrapNote` has `shoot_day_id`, `newWrapNote` takes it, and `dailyReports` places a linked note on its day's current number. `ProductionReportView` saves the day's id on a new or edited wrap note and shows, on each day, the other records that name it (media offloads and the like). `OlderPermits.permitAsDocument` uses the entry's linked place first. No migration.

**Not built:** the crew and vendor screens' counts (3.79 (a)). There is no vendor or shoot-day delete in the app, so there is nothing to undo there yet.

Verified: `tsc`; `eslint` on the changed files; the unit tests for daily reports and old permits (17, five new); the full unit suite before the push.
