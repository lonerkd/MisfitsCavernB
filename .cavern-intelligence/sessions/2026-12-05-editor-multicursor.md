# 2026-12-05 — Several carets in the editor (wishlist 4.7)

**What:** multi-cursor and block selection in the script editor. Ctrl/⌘ D selects the word, then each next copy (case-sensitive, wrapping). Ctrl/⌘ Alt ↑ ↓ adds a caret above or below. Alt + click adds a caret, and Alt + Shift + click selects a block. Escape or a plain click goes back to one caret. Typing, deleting, arrows (with Shift), Home/End, copy, cut and paste act on every caret.

**Files:**
- `lib/scriptos/multicursor.ts`: the pure edits (9 tests).
- `components/editor/useMultiCursor.ts`: the state and keys.
- `components/editor/MultiCaretLayer.tsx`: the drawing.
- Wired in `app/(suite)/editor/page.tsx` (first in `handleEditorKeyDown`) and in `components/editor/WriteView.tsx`.
- Listed in the shortcuts panel (`lib/os/shortcuts.ts`).

**Decided:** extra carets are dropped, not moved, when the text changes from elsewhere (co-writer, undo). Mapping them through Yjs would be the next step if it bites. Ctrl+D is not bound anywhere else in the suite (checked `lib/os/chords.ts`). `matchChord` ignores chords with Alt, so Ctrl+Alt+↓ does not also step a scene.

**Verified:** typecheck, lint, the full unit suite (4,531 passed) and the build pass. `e2e/editor-multicursor.spec.ts` passed against the local stack. In a screenshot (desktop), the two selections sit exactly on both copies of "Maya".

**Not built:** Tab and autocomplete use the box's own caret only. Edits made with several carets do not count towards the writing streak. There is no way in on a phone (no Ctrl or Alt).

**Fix (2026-12-05, in the editor batch):** Ctrl/⌘ D pressed twice within one frame picked the word twice and never reached the next copy: the first press set the box's selection only in the next animation frame, so the second read the old caret (the spec failed about one run in four). The selection is now set at once when the words are unchanged (`useMultiCursor.ts` `show`); `useMultiCursor.test.tsx` reproduces it (failed before, passes after), and the spec passed 5 of 5.
