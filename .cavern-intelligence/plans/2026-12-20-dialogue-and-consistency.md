# Dialogue and Consistency: a definition (2026-12-20)

> **Canon (2026-12-26):** this plan is a design record. What is decided, what comes next and in what order live in [CANON.md](../CANON.md); where they disagree, the canon wins.

**Status:** the repository names "Dialogue" and "Consistency" as unbuilt views (a Studio thread's ask) but defines neither: no plan, bible page or backlog item says what they show. Searched: `backlog-detail.md`, `plans/`, `bible/`, `archive/design-specs`. This note defines them from what the code already knows, so they can be built as slices; **no UI was invented or built here**, and the Studio's Story tab (`components/studio/tabs/StoryTab.tsx`, sections Story / Characters / Scenes / World) is another thread's surface, so any build is a coordinated edit there.

## What already exists (so nothing is built twice)
- **Consistency checks** are built (2026-11-22): `lib/scriptos/character-checks.ts` finds a name spelled two ways, speaking before introduction, speaking after a death beat, one line only, introduced and never speaking; each has a reason and a jump; dismissals are kept with the script (`components/editor/CharacterWarnings.tsx`, `CharacterInsights`).
- **Who talks to whom** is built: `lib/scriptos/relationships.ts`, list and diagram in Studio › Characters.
- **Dialogue counts** per character are in editor › Stats and on casting footprints.

## Definitions
**Dialogue** — one view of what a character says, across the whole script: pick a character (or a pair), read their lines in order with the scene each sits in, a count and a share of the script's dialogue, and a jump to the line in the editor. Read-only; data is the parsed script (`useScriptCharacters`), no new storage. Done when: a character with lines in three scenes lists all of them in script order, each line jumps to its place, and a script with no dialogue says so. It is the reading half of table-read preparation (4.14) and what an actor's sides (casting) filter from.

**Consistency** — one view that gathers every check the script and the project can fail, by kind, so a writer clears them in one place instead of finding them per character. Starts with the existing character checks; slice 2 adds the checks the graph makes possible and the editor cannot: a character in the cast list who has no scene; a location used in the script but not in the Locations tool; a shoot day scheduled for a scene that was cut; a story-day order that contradicts scene order (film-graph step 3). Every item: what, why, a jump, and a dismissal that persists for every co-writer (the existing mechanism). Done when: each kind has a test that produces it and one that does not, a dismissed item stays dismissed after reload, and the count shown beside the tab equals the items listed.

## Slices
1. Dialogue view, read-only, in Studio › Characters as a second pane (S/M).
2. Consistency view gathering the existing character checks (S).
3. Cross-tool checks above, each its own small PR with a persona-free unit test (M).

**Owner call before building:** whether these are views inside Characters or sections of the Story tab; the Studio thread owns that layout.
