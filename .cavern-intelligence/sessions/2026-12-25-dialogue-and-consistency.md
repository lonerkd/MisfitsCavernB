# 2026-12-25: Dialogue and Consistency, first slices (BACKLOG 3.58)

Studio › Characters gains two read-only panels under the script's own warnings. **Across the project** (`ProjectConsistency`) reads the
script against the saved characters and the Locations tool: a saved character in no scene, a place the script uses that Locations lacks
(INT/EXT ignored; a room counts as its place). A source that has not loaded is never read as empty. **Dialogue** (`CharacterDialogue`)
picks a speaker and lists their speeches in script order with the scene of each, a count, their share of the spoken words, and a jump to
the line. Both are derived from the parse; nothing is stored, no migration.

Pure logic with tests: `lib/scriptos/dialogue.ts`, `lib/scriptos/consistency-checks.ts` (four rules; two of them, a shoot day scheduling
a cut scene and story days running backwards, are not fed by any screen yet). Component tests cover the jump, the picker, the empty
and loading states.

**Placement:** Characters, as the plan recommended; each panel is one component, so moving it is one line. **Not looked at in a
browser:** the layout of the two panels at 390 and 1280 px; the PR is held open for that.
