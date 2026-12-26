# 2026-12-26 — Wardrobe on the character card (4.8)

Each card in the Studio's Character bible now lists the wardrobe the breakdown tags on the scenes that character is in ("Wardrobe: Trench coat (sc. 1, 4)"). It reads what already exists (`scene_characters` links through `StudioContext.castOf`, the breakdown's wardrobe category, `scene_elements` tags) in a pure helper, `lib/characters/wardrobe.ts`, and stores nothing; tagging stays in the breakdown. No migration.

- Unit tests: `lib/characters/wardrobe.test.ts` (scene numbers in script order, other categories and other characters' scenes left out, no wardrobe category).
- Browser: `e2e/character-insights.spec.ts` gained a case that tags a coat on the first scene and expects the card to show it; passed on the local stack, and the card was looked at at 1400 px.
- Backlog: 4.8's "wardrobe from the breakdown" struck; left there: voice samples (with 4.14), per-direction relationship kinds (a migration), arc beats by scene id, a shared dismissal.
- 4.1 uploads: the entry still listed a cancel button and a retry as left; both are in the code (`uploadActivity` Cancel control, one retry in `uploadWithProgress`), so the entry is corrected.
