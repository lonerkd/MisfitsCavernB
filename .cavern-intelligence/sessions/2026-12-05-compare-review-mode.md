# 2026-12-05 — Review mode in Compare (wishlist 4.12)

**What:** Compare gains *Review into draft…* when the draft is on one side: every stretch where the other version (a locked revision or another script of the project) differs is a card to take or leave, nothing ticked to start, and the ticked ones land in the editor as one edit (Ctrl/⌘ Z takes them back). It reuses the branch merge with the draft as its own ancestor, so no change can clash. The change cards moved from `ScriptBranches.tsx` to `MergeChunks.tsx` so both use them; a numbered card ("2 · INT. ATTIC") says its place, so two changes in one scene are told apart (found by the spec: three cards shared one name).

**Files:** `components/editor/ReviewChanges.tsx` (+ test), `MergeChunks.tsx`, `CompareVersions.tsx` (`onTake`), `ScriptBranches.tsx`, `app/(suite)/editor/page.tsx`; `e2e/compare-versions.spec.ts` gains the review journey.

**Verified:** typecheck, lint, `vitest components/editor` (139 passed), `e2e/compare-versions.spec.ts` and `e2e/script-branches.spec.ts` against the local stack (4 passed); looked at the review dialog at 1400 px and 390 px (stacked, no overflow). No migration.

**Left:** in backlog-detail 4.12 (moved scenes read as several line changes; review into a branch).
