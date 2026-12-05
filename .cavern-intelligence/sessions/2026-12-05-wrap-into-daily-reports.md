# Wrap reports fold into the daily Production reports — Dec 5, 2026

The second overlap in step (d) of the plan "Production tools by workflow stage". The
Production report (one per issued call sheet, figures computed from the scenes and the
set log) and Wrap reports (a typed list in `production_records`, kind `wraps`: shots,
pages, incidents, notes) described the same day twice. The owner chose one daily report
(decision card, 2026-12-05).

- `lib/studio/daily-reports.ts`: `dailyReports(sheets, wraps)` joins them, one row per
  shoot day (a day with only a sheet, only a wrap note, or both); the newest wrap note
  leads and any others show under it. `newWrapNote` makes a record the old shape, so
  `ClaimsFromWraps` (insurance claims from wrap incidents) keeps working unchanged.
- `ProductionReportView` shows each day's figures, "no call sheet" where there is none,
  "Typed at wrap" figures from old records, and a Write / Edit the wrap notes editor
  (Incidents, Wrap notes) that saves to the `wraps` list. The printed report gains
  Incidents and Wrap notes sections.
- `WrapView` and `WrapFromDays` are gone; the `wrap` view id stays so old links and the
  directory chip ("· in Production reports") open Reports. `RECORD_PRINT.wraps` is
  `retired`, so no view prints the old list. Nothing is deleted.

Checked: typecheck, lint, the unit suite (`daily-reports.test.ts`, the print test),
`next build`.
