# 2026-12-26: word-level clashes in a branch merge (4.12)

A clash between a branch and its source is no longer all or nothing when the two sides changed different words of the same line. `mergeWords` (pure, `lib/scriptos/merge.ts`) runs the same three-way alignment over words; `mergeScripts` attaches the result to the clash as `combined`, and the merge card shows a fourth choice, "Combine the words", and underlines the words each side changed (`changedWords`). If both sides changed the same word differently there is no combination and the writer picks a side as before. No schema change; `MergeChoice` gained `'words'`.

Also: the PR conventions (`tools-and-access.md`) now say a PR title never carries approval state (owner, 2026-12-26).

Verified: `vitest run lib/scriptos/merge.test.ts` (6 new tests), typecheck, eslint; `e2e/merge-words.spec.ts` and `e2e/script-branches.spec.ts` (3 tests) passed against a production build on the local stack; looked at the merge dialog at 1400 px: both lines show their changed words underlined and "Combine the words" sits beside the other three choices. Not verified: the dialog at phone width.

Phone width, added 2026-12-26: `e2e/merge-words.spec.ts` has a 390 px test (the merge sheet stacks both sides, stays inside the screen, "Combine the words" and Merge can be pressed). Looked at: the editor's floating scene bar and round button paint over the sheet's footer corner; recorded in 4.12 as the next small fix.
