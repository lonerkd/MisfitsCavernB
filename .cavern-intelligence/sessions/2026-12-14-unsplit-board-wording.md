# 2026-12-14 — A board not split into days says so in the Breakdown too

`scenes.shoot_day` defaults to 1 on purpose (the board's holding state). The Schedule header already said "not split into days yet" (`scheduleSummary`); the Breakdown's sheets grouped by day and the day-cost view still read it as a real "Day 1". `lib/studio/stripboard.ts` gains `isUnsplitBoard` (two or more scenes, all on day 1; `scheduleSummary` uses it too) and `BreakdownView` shows "Not split into days yet" for the group header, the day-cost heading and its aria-label when it is true. No schema change.

Left (backlog 3.65): the call sheets panel and `lib/today/looks.ts`.

Verified: `npm run typecheck`, eslint on the three files, vitest on `lib/studio/stripboard` and `components/studio/production` (201 passed), a unit test for `isUnsplitBoard`. Not verified: looked at in a browser (a cloud container has no local Supabase to import a script into).
