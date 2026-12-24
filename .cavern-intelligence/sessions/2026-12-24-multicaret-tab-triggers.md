# 2026-12-24: Tab and `;trigger` at every caret (4.7)

- **Found:** with several carets `applyKey` leaves Tab to the box, so Tab ended multi-caret mode and cycled only the box's own caret's line; a trigger picked from the suggestion list was put in as typed (`;cold`) at the carets.
- **Built:** pure `cycleEach` and `expandEach` in `lib/scriptos/multicursor.ts` (and `expansionAt` in `lib/scriptos/snippets.ts`, the same expansion as a replacement). `useMultiCursor` takes an `onTab` option; the editor page answers it: a `;trigger` before any caret expands (those carets only, each landing where its snippet's `{cursor}` says, macros read that caret's own scene), otherwise every caret's line takes the next element (Shift: the previous), a line with two carets once, an empty line left alone. Accepting a `;trigger` from the list at several carets expands it at each. `replaceEach` can now put a caret inside what it inserted (`at`). With one caret nothing changed.
- **Rule:** when Tab finds a trigger at some carets and none at others, only the expansion happens (no mixed cycle and expand).
- **Not done:** an empty line with a caret does not start a fresh element at several carets (one caret does).
- Tests: `lib/scriptos/multicursor.test.ts` (5 new), `components/editor/useMultiCursor.test.tsx` (2 new), `e2e/editor-multicursor-tab.spec.ts` (3).

Verified: tsc, eslint on the touched files; local stack with a production build: `editor-multicursor-tab` (3), `editor-multicursor`, `editor-multicursor-suggest` (2), `editor-multicursor-cowrite`, `editor-snippets` and `editor-caret-after-edit` (2) pass. Not verified: a real phone (no multi-caret there).
