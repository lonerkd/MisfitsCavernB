# 2026-12-24: Tab on an empty line, several carets (4.7)

- `cycleEach` takes an optional `onEmpty` (what a caret on an empty line starts, and where the caret lands in it); the editor passes the scene template, the same one a single caret's Tab inserts (`insertSnippet(..., 'scene')`). Carets on an empty line each start one; carets that share a line count once. Without `onEmpty` an empty line is left alone, as before.
- **Flake found and fixed in the specs:** `editor-multicursor-suggest` failed 1 run in 8 (the list was empty): the names it offers come from reading the script, which lands a moment after the text. The two multicursor suggestion/trigger specs now wait 1.5 s after the text appears; 24 of 24 passed after. Not a product defect for a person typing; noted in case the list is ever wanted the instant a script opens.
- Tests: `lib/scriptos/multicursor.test.ts` (1 new, red before `onEmpty`), `e2e/editor-multicursor-tab.spec.ts` (1 new).

Verified: tsc, eslint on the touched files; lib/scriptos + components/editor unit suites; local stack with a production build: `editor-multicursor-tab` (4), `editor-multicursor`, `editor-multicursor-suggest` (2), `editor-multicursor-cowrite`, `editor-snippets` pass; the two edited specs 24 of 24 on repeat. Not verified: a real phone.
