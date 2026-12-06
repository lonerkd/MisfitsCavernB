# A rundown's minutes on the scene card (2026-12-06)

Slice 6 leftover, decided without a migration (owner: "up to you"; the coordinator chose to keep minutes on the scene's own card). A section headed `1:30 - Sponsor` shows "Starts at 1:30" and "Runs about 5 min" (until the next timed section) on its scene card (`rundownTimes` in `lib/film/card.ts`). Nothing is stored apart from the heading, so editing the heading edits the minutes; a screenplay slug shows none. Test: `lib/film/card.test.ts`.
