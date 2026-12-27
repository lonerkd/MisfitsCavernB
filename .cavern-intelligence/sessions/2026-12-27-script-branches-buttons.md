# 2026-12-27: ScriptBranches on the shared Button (3.73)

The merge dialog and the branches list in `components/editor/ScriptBranches.tsx` used nine raw buttons with two local style objects. They now use `Button` (quiet and small for the list actions, quiet for Cancel, primary for Apply), the two style objects are gone, and the raw-control baseline fell from 614 to 605. Not in a file another lane holds (the editor page, `sync.ts`, the Studio production panels). `e2e/script-branches.spec.ts` passes on desktop and phone.
