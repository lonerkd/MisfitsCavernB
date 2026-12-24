# 2026-12-24: meal penalty on the call sheet (3.79 (d))

- **Data:** `INDUSTRY_RULES` gains `mealPenaltyGraceMinutes` (0), `mealPenaltyPeriodMinutes` (30) and `mealPenaltyAmount` (25 USD per unit per person, a placeholder default). `mealPenalty` and `stampTime` in `lib/industry/rules.ts` are pure.
- **Source of the meal time:** the call sheet has no meal field; the On set **Lunch** stamp (`set_log`, latest wins, as elsewhere) is used. With none, the **Wrap** stamp is used and the line says "if no meal was served". The planned wrap is never used. Only stamps in the 24 h from the day's call count, read in the viewer's time zone.
- **Reader:** an open day on the call sheet shows one line when units are owed; on time it shows nothing.
- **Not modelled:** escalating half-hour rates, second meals, per-person calls (it is measured from the general call), per-project overrides.
- **Next:** DOOD report codes. `lib/studio/meal-plan.ts` still carries its own 6 h.
- Tests: `lib/industry/rules.test.ts`, `e2e/call-sheet-turnaround.spec.ts`.

Verified: typecheck, lint, unit tests, build, budget; local stack with a production build: the call-sheet specs pass and the penalty screenshot was looked at. The amounts are defaults; no union's terms were checked.
