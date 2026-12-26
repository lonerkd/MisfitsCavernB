# 2026-12-26: suggested edits, fact predicates and the draft overlay, the pure logic (BACKLOG 3.88, slices 15 to 17)

Three pure modules from the slices 14 to 17 build pack, each with unit tests. No route, screen or migration; they build on the
owner's rulings (agent suggestions taken from a branch layer, facts that evolve) and are what the panels will call.

- `lib/scriptos/suggestions.ts` (slice 15, P15b): `planSuggestion(content, ranges, chunks)` says per scene whether a suggestion is
  clean (the scene is as the suggester read it), changed since (the three-way merge from `lib/scriptos/merge.ts`) or gone; and
  `applyTaken` writes the text from the writer's choices, last range first, in the text's own line breaks. An unpicked clash throws,
  as the merge view never offers Take before every clash is picked.
- `lib/facts/predicates.ts` (slice 16, P16b): the core predicates with plain words and value types, a pack's own predicates over
  them, an unknown predicate read as its own words, and `factValue` checking a typed value. The pack entries' `facts` map in
  `lib/os/kinds.ts` is not added yet: `predicateOf` takes the map as an argument until a pack defines one.
- `lib/drafts/overlay.ts` (slice 17, P17b): `applyOverlay` lays a draft's staged changes over the live rows (patches, new rows,
  removed rows, the latest of a folded change), `changedSince` and `draftCount`.

**Verified:** the three test files (16 tests pass), `npm run typecheck`, `eslint`, the full `npm run test` in the pre-push hook.
**Left:** everything that needs the sandbox and facts migrations (slices 11, 15-A's M15′, 16-T's M16′) and the panels.
