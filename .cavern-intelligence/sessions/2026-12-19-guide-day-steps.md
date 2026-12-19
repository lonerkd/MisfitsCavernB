# 2026-12-19 — The Guide's shoot-day steps read the day that matters now

**Why:** the Guide's *Check your call sheet*, *Log your hours* and *Back up every card, twice* ticked from the project's
whole history: one sheet acknowledged in week one, one timesheet row or one verified card on day one kept them ticked for
every day after (the film launch list, BACKLOG 3.63; STATE 1a(e)).

**What:** `lib/guides/shoot-day-facts.ts` (pure, tested) works out the day the steps read, and `readWorkFacts` in
`lib/supabase/progress.ts` feeds it (shoot days, issued call sheets, the viewer's acknowledgements and hours, the card
offloads):
- *Check your call sheet* (`my_sheets_seen`): 1 only when the viewer acknowledged the sheet of their next day on or after
  today (the last one once the shoot is over) at its current version, so a re-issued sheet opens the step again.
- *Log your hours* (`my_hours`): the viewer's timesheet rows dated the last shoot day on or before today.
- *Back up every card* (`offloads`, `offloads_pending`): the offloads dated that day (`offloadsOn` from `day-path.ts`,
  the same rule On set's day path uses).
- Before the first dated day has been shot, hours and cards count everything logged, as before, so planning-stage
  projects see no change. A shoot day's date comes from the schedule or its call sheet.

No migration; no new fact names (the rules and the Guide engine are unchanged), only what the four facts mean
(`lib/os/fact-sources.ts`).

**Verified:** `lib/guides/shoot-day-facts.test.ts` (10 cases), the Guide, rules and progress tests, typecheck, lint, build.
Not verified: a crew member's real account across two shoot days.
