# 2027-01-02 — the crew's call sheet lists the day's scenes by the day's record (3.18, shoot days)

`getCallSheetView` (the page the crew open, `/call/[id]`) listed a sheet's scenes with `scenes.shoot_day = sheet.shoot_day`. It now uses the sheet's own link, `scenes.shoot_day_id = sheet.shoot_day_id`, and falls back to the number only for a sheet that carries no link. A scene that only says the number, with its link cut, no longer appears on the sheet. No migration; same read, same access. `tests/integration/call-sheet-view.test.ts` gains the case (fails on the old read, passes on the new).

Left in the shoot-day move: `getDayClock` (the island's clock, asked by day number), the Studio's stripboard, transport, cast breakdown, weather, daily reports, scene cost and schedule versions (each pairs by number, a few readers per PR), `lib/studio/onset.ts` (sort tiebreak only; fine).
