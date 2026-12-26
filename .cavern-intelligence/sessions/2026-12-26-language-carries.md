# 2026-12-26: a language carries through a conversation (BACKLOG 3.21)

Scripts tag only the first cue of a conversation (`ABUELA (Spanish)`), so the reader counted her later speeches as the script's own language. Now `scriptKnowledge` (`lib/scriptos/knowledge.ts`) carries a speaker's tagged language to their untagged cues in the same scene, until a later cue of theirs is tagged otherwise; a new scene starts fresh. Each language reports `carriedSpeeches` (how many of its speeches had no tag of their own), and the Script tab's *What the reader knows* says how many were carried, so the guess stays visible. No parser or classifier change, no migration.

**Verified:** `lib/scriptos/knowledge.test.ts` (carry, replacement by a new tag, reset at a scene, the existing language test updated for one carried speech), `lib/scriptos` and the panel's tests (1010 passed), typecheck and eslint clean.
