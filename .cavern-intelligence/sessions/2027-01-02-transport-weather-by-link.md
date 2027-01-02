# 2027-01-02 — Transport and Weather place a day's scenes by the day's record (3.18, shoot days)

Both views matched a day's scenes by the number they carry (`sc.shoot_day === day.day_number`). They now use the one rule every other reader uses, `lib/film/on-day.ts` (`scenesOnShootDay`, `isOnShootDay`): a scene linked to a day's record is on that day and no other; a scene with no link is placed by its number. `dayExposure(scenes, day)` takes the day (id and number) instead of a bare number. No migration. Unit: `lib/studio/weather-plan.test.ts` gains the linked-not-number case.

Looked at: Shoot › Transport on a seeded project with two dated days reads "Day 1 … 10 scenes · 5 locations" at 1280 and 390 px; Weather shows its "No locations with coordinates" state there, so the exposure lists are covered by the unit test only.

Left in the shoot-day move: the stripboard, cast breakdown, daily reports, scene cost and schedule versions (each pairs by number), and `getDayClock` (asked by day number).
