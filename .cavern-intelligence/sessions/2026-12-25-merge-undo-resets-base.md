# 2026-12-25: a bare undo after a merge resets the branch record too (4.12)

`ScriptBranches` watches the text: once the merged words were on screen and the text is back to exactly what it was before the merge (Ctrl/⌘ Z), it resets the branch's `branch_base` (the same `markMerged` the panel's Undo merge uses) and says so, so the changes are offered again instead of counting as merged. Failure is told, not silent. Test in `ScriptBranches.test.tsx` (10 pass). Only while the panel is mounted; closing it first leaves the old behaviour (the panel's Undo merge still works).

Verified: `vitest run components/editor/ScriptBranches`, typecheck, eslint. Not verified: a person pressing Ctrl/⌘ Z in the editor in a browser.
