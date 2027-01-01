# Session - 2027-01-01: a day's call sheet is found by the day's record (BACKLOG 3.18, shoot days)

Follows #1966 (scenes on a day by the record). Four readers found a day's call sheet by number (`sheet.shoot_day === n`): Catering (the meal time check and the headcount from the sheet), Weather (copying the forecast onto the sheet), the meal plan (`mealSuggestion`) and the call sheets' own `sheetFor`. They now use `sheetOfDay` in `lib/film/on-day.ts`: the sheet linked to the day's record when both carry the link, else the sheet with the day's number, and never a sheet linked to another day because its number matches. A day has at most one sheet (`call_sheets_shoot_day_key`). No migration.

**Verified:** `on-day.test.ts` 10 tests (three new for `sheetOfDay`), a new `meal-plan` case (a day's sheet found by its record when the numbers disagree); full gate in the PR body.

**Left (S):** the owner's unconfirmed-sheets query (`getUnackedSheets` in `lib/supabase/today.ts`), which pairs call sheets with their days by number.
