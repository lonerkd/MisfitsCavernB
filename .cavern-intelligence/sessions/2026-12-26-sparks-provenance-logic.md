# 2026-12-26: sparks and provenance, the pure logic (BACKLOG 3.88, slices 4 and 5)

From the slices 4 to 6 build pack (P4b and P5): the rules, with unit tests, so the routes and panels can be built on them once the
local stack runs. No migration, no route, no screen.

- `lib/intake/split.ts`: `splitPaste` makes one spark per line when every line is a link (at most 50, the rest counted), and keeps
  anything else whole, as typed.
- `lib/intake/visible.ts`: `isSpark` leaves Capture's bookkeeping rows out of the Sparks list (source `capture`, and `paste` rows
  made before the gate); `effectiveState` reads a promoted row whose thing was deleted as kept, with `was_promoted` (pack Σ4).
- `lib/studio/paste.ts`: `readPastedText`, plain text for the spark field; `readPaste` is unchanged.
- `lib/core/provenance.ts`: the six tiers, `tierOf` (a Library note is a concept, any other Library item a reference: pack Σ6),
  `isBackwards`, `walkDepth`, `walkProvenance` (breadth first over the four reserved link kinds, both ways, loaders injected, a node the
  reader may not see dropped with its edges, 200 nodes at most) and `byTier` for "Where this came from".
- `lib/os/kinds.ts`: `KindDef.tier`; the pack kinds get the pack's tiers (craft for episodes, levels, quests, tracks, chapters, comic
  pages, pieces and shorts; reference for sources; constraint for sessions; release for releases and submissions); `SPARK`, known to
  `kindDefOf` and in no pack (Σ5); `toCustomKinds` keeps a stored tier but never `spark`. The `project_formats.kinds` check is an
  array and size check only, so a stored `tier` key is accepted.

**Verified:** the six test files (99 tests pass), `npm run typecheck`, `eslint` on the changed files, the full `npm run test` in the
pre-push hook.
