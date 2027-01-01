# Session - 2027-01-01: scenes are put on a shoot day by the day's record (BACKLOG 3.18, shoot days)

Five readers found a day's scenes by the day's number (`scene.shoot_day === n`): the call sheets (the day's scenes, cast, places and look changes), the production report, On set, the Path's Today line and the director's live day (`/direct`). They now share one rule, `lib/film/on-day.ts`: a scene linked to a day's record (`shoot_day_id`) is on that day and no other; a scene with no link yet is placed by its number; a reader without the day's record (a call sheet with no link, the day list still loading) falls back to the number. The call sheets keep counting an unnumbered scene on Day 1, as `move_shoot_day` does. The film card uses the same helper instead of its own copy. The live day's query now reads `shoot_day_id` for the sheet and the scenes. No migration.

Owner's call 2027-01-01: "Touch them" (On set and the Today line are in this slice).

Also in this PR: BACKLOG §1 loses the `character_id` on castings entry (the casting tables have carried `character_id` with link triggers since `20261126000100` and `20261127000800`; nothing was left to build), and STATE item 2 records `20270101210000` and `20270101211000` live on both databases.

**Verified:** `lib/film/on-day.test.ts` (7 tests: link wins, number for an unlinked scene, number when the reader has no record, unnumbered scenes only where a reader says which day); `live-day.test.ts` gains a case where a scene linked to another day stays off the day whatever number it carries; `lib/film` and `live-day` 228 passed. Full gate in the PR body.

**Left (S, tidiness):** call sheets found by number in Catering, Weather and the meal plan; the owner's Today number maps (`lib/supabase/today.ts` line 164); the stripboard writes the number by design and the trigger keeps the link.
