# 2026-12-26: the meal plan prints (BACKLOG 3.45)

- **Gap:** Catering & meals was one of the few Production tools with no Print / CSV, so the person ordering the food had nothing to hand over.
- **Built:** `lib/studio/catering-print.ts` (one row per planned day: day, date, people, meal time, status, vendor, dietary, notes; a missed first-meal deadline reads "(late)"; a note says how many shoot days have no plan) and a Print suite button in the tool's header, through the kit, so it gets Print / PDF, CSV and Excel. No migration.
- Tests: `catering-print.test.ts` (3), `e2e/catering-print.spec.ts` (the CSV from the real tool; it waits for the plan to show first, since the days load after the project).
- **Transport sheet too** (`lib/studio/transport-print.ts`, `transport-print.test.ts`): each dated day's stops in order with address and contact, a note on company moves and on places with no address; e2e in the same spec file.
- Still without print in 3.45 (checked by reading the views): Readiness, Weather, Director's notebook, On set.
