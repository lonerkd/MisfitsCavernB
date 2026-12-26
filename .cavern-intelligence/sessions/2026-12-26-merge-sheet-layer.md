# 2026-12-26: the merge sheets above the dock, and a moved scene as one change (4.12)

**Overlap.** On a phone the merge sheet's footer sat under the editor's floating scene bar and its round button: the sheet was drawn inside the Tools panel, whose own stacking context kept its z-index below the dock. `MergeDialog` (`ScriptBranches.tsx`) and `ReviewChanges` now render with `createPortal` into the page body, like `components/ui/Modal.tsx`. `e2e/merge-words.spec.ts` checks that the point at the middle of Merge belongs to the sheet. Compare and Diff were not checked for the same overlap.

**Moved scene.** Review mode offered a moved scene as two cards (cut here, added there). `movedBlocks` (`lib/scriptos/merge.ts`, needs two or more lines of text so a repeated line is never a move) pairs them, and `ReviewChanges` shows one card, "Moved: <first line>", taken or left whole and counted once.

**Version history.** Proposal only, written into the owner's list and 4.12: a new `script_versions` table with RLS, a save RPC with a 50-autosave cap, a persona test, a client write on leaving the editor or every 15 minutes. No migration written.

Verified: `vitest run lib/scriptos/merge.test.ts components/editor/ScriptBranches components/editor/ReviewChanges` (8 new tests), typecheck; `merge-words`, `script-branches` and `compare-versions` specs (9 tests) on a production build and the local stack; the sheet looked at at 390 px, Merge and Cancel fully clear of the bar. Gaps, named in the backlog: the Compare and Diff sheets were not checked for the same overlap, and the moved-scene card has unit tests but no browser spec yet (4.12, Left).
