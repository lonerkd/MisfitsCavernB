# Sound: scenes first, and the island (2026-12-06)

- **S2.** The Scenes room now leads with a card per scene (number, heading, mood colour, its music or "No music yet" with a one-tap Find), a headline ("2 of 9 scenes have no music yet") and an All / No music filter (`components/audio/SceneCards.tsx`, `lib/audio/scene-cards.ts`, tested). The legend moved from below the timeline to above its lanes. The page opens on Scenes, not Find.
- **S4.** Sound tells the island its scene count, the scenes without music and what is playing (`usePillStage` in `SceneTimeline`), and the page pads its bottom so the island does not cover the last line.
- **Not done:** S3 (Find, Library and tags as one finding surface, M), lane labels and scene names on the timeline blocks (the numbers are there).
- Not verified: a browser look.
