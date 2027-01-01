# 2027-01-01 — Long-list sweep (Characters, consistency, dialogue, Continuity)

Measured with a seeded 77-character, 60-scene script. Page heights before: Characters 9,980 px, Continuity 45,740 px (58,028 on a phone); Breakdown 1,494 and Readiness 4,548 already sit behind the long-list bar and needed nothing.

- Characters (`CharacterBible`): over 12 cards, up to five leads (most speaking scenes) stay on show, the rest scroll in a fading window; a card's wardrobe shows three items and six scene numbers with "Show all".
- Consistency warnings, project findings and one character's speeches (`CharacterWarnings`, `ProjectConsistency`, `CharacterDialogue`): over a handful, the list scrolls in a fading window (`VerticalFadeScroller`); every item stays reachable.
- Continuity: over eight scenes each scene is one heading line until opened, with Open all / Close all.
- Specs: `e2e/long-lists.spec.ts`; `e2e/studio-rail.spec.ts` gains a mouse drag and a touch drag (CDP touch events) of the rail edge.
- Not done: other tools were not measured (Crew, Locations, Schedule, Budget); a phone screenshot pass of the new Characters window was not repeated after the change.
