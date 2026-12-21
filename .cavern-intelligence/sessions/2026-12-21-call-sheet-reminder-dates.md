# 2026-12-21: call-sheet reminders store the date, not "Tomorrow" (3.83)

`send_call_sheet_reminders()` wrote "Today: ..." or "Tomorrow: ..." into the stored notice, so a reminder still in the bell days later (or in Home for an October day) read wrongly. Migration `20261221120000_call_sheet_reminder_dates` redefines it to store the date ("Tue Dec 22: Night Shoot, Day 1"). Same signature, grants and cron job. Persona test `tests/integration/call-sheets.test.ts` now pins the dated title.

Review (RULES 11, self): one function body, only the title expression changed; SECURITY DEFINER, empty search_path and the service_role-only grant are unchanged, so no allowlist change.

Verified: `db:reset` on the local stack, `call-sheets.test.ts` (7 passed), `db:drift --update`. Applied to production then staging after merge (see STATE).
