# Characters: voice samples and relationships from both sides (4.8)

**Migration `20270102003000_characters_voice_samples_kind_back.sql`** (not applied by this session; the upgrades lane applies it, staging then production).

- `character_relationships.kind_back` (nullable, 1 to 60 characters): what the other character is to this one. `kind` stays "what this one is to the other". The card reads "Mentor · BEN — BEN is student to MAYA"; an old row without it reads as before.
- `character_voice_samples` and a private `character-voices` bucket. Decided inside the slice, since the backlog did not say: people who shape the project add and remove samples; anyone who can open the project hears them; audio only, 10 MB, at most 5 per character, each with a short label. RLS through `can_access_project` and `can_shape_project`; storage paths start `project/character/`; a trigger keeps the character in the same project and enforces the limit.
- UI on the character card (`CharacterCardDetail.tsx`): an "And back" field on the relationship form, and a Voice samples block (pick a file, name it, add; Play fetches a five-minute signed link). On a phone the file picker offers recording. Recording in the browser is not built.

Verified: migration applies on a fresh local reset; `tests/integration/character-voices.test.ts` with `character-cards.test.ts` 16 passed (owner, crew, viewer, outsider); unit tests for the helpers and the card; `e2e/character-cards.spec.ts` extended and passed on the local stack; the card looked at at 1400 px.

Also corrected 3.91's backlog entry: its migration is live on both databases and #1953 is merged.
