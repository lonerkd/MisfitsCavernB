# 2026-11-28 Characters, slice 2: cards, arc timeline, named relationships, compare

BACKLOG 4.8, the owner's next parked slice (STATE 2d, 2e item 4). Built by an agent on 2026-11-27, reviewed and fixed here, shipped as its own solo PR (three migrations).

- **Migrations** `20261127000400_character_cards`, `...410_character_arcs`, `...420_character_relationships`: three tables, RLS from birth (read `can_access_project`, write `can_shape_project`, `(select auth.uid())` for authors, an `exists` that the character(s) belong to a script of the row's project). Keyed by `script_characters.id`, the row the look-board hangs on.
- **Code:** `lib/characters/{cards,arcs,compare}.ts`, `components/characters/CharacterCardDetail.tsx`, `CharacterCompare.tsx`, per-card warnings in `CharacterBible.tsx`, the print kit's character bible carries the new fields.

**Review fixes (2026-11-28):**
- `moveBeat` wrote list indexes as positions, which collide after a delete (positions have gaps) or when two beats hold one position; it now trades the positions the beats actually hold and renumbers on a tie (unit tests).
- A relationship could be written both ways (A to B and B to A): a unique index on the unordered pair, and `saveRelationship` updates the existing row in either direction instead of upserting on the ordered pair.
- `created_by` on arcs and relationships is kept by trigger on update (a co-writer's edit no longer re-attributes the row).
- Persona tests for the reverse duplicate and for authorship.

**Independent review (fresh agent, 2026-11-28):** no RLS or security findings. Fixed: removing a beat or relationship as someone who cannot shape the project did nothing and said nothing (a delete filtered by row security returns no error; it now checks the returned rows and toasts); saving a relationship from the other character's card kept the stored direction, so "Parent" read the wrong way round (it now turns the row to the direction written); `moveBeat` also renumbers when a third beat ties with one of the pair. Recorded, not fixed: moving a beat is two writes, not one (a failure on the second leaves a tie, which the next move repairs).

**Verified:** see the PR (typecheck, lint, unit, `tests/integration/character-cards.test.ts` and `index-hygiene`, a build against the local stack and `e2e/character-cards.spec.ts`).

**Not done:** see BACKLOG 4.8 "To add". Apply the three migrations to production then staging after merge, then the drift check.
