# 2027-01-02 — a performer's scenes are dated by the day's record (3.18, shoot days)

`getMyScenes` (the performer's Today: the scenes they play in, and when each is next shot) paired a scene with a call sheet by the number the scene carries (`scenes.shoot_day` = `call_sheets.shoot_day`). It now goes by the day's record: the scene's `shoot_day_id` finds the dated sheet on that day (`call_sheets.shoot_day_id`), and the day number comes from `shoot_days`. A scene that only carries the number, with its link cut, is no longer dated. No migration. `tests/integration/my-scenes-by-link.test.ts` fails on the old read ("Day 1, <date>" for the number-only scene) and passes on the new one.

Left in the shoot-day move, each a few readers per PR: the number maps in `lib/today/owner.ts` and `getUnackedSheets`, and the Studio's On set, call sheets, breakdown, money, production report and continuity; finance and casting files wait for their open PRs.
