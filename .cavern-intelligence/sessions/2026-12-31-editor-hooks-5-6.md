# 2026-12-31: editor split hooks 5–6 — revisions load and keyboard chords out of the page (3.92, CANON queue #9)

`app/(suite)/editor/page.tsx` shrinks by the two effects below (~44 lines by the same count); the handlers that remain are the next hooks.

- **`useScriptRevisions`** — the saved-versions load effect and its state (`revisions`, `revisionsFor`): server copies first, this device's copies when the server has none or the fetch fails (the toast still says so). Locking a version stays in the page, consuming the hook's `setRevisions`.
- **`useEditorChords`** — the window keydown effect: suite chords (save/find/focus/go-to/scene steps), editor undo/redo only while writing in the box, Escape puts away open chrome, Alt+arrows walk the jump history. The steppers are wrapped in `useEffectEvent` *inside* the hook — the page's wrappers could not be passed down (rules-of-hooks lint forbids assigning or passing effect events).

**Bug found by the new test:** Ctrl+ArrowUp/Down scene stepping never fired. `lib/os/chords.ts` stores those keys as `'ArrowDown'`/`'ArrowUp'` while `matchChord` compares against the event key lower-cased, so `editor.next-scene`/`prev-scene` could never match (the shortcuts panel still displayed them). The matcher now compares case-insensitively; `chords.test.ts` and the hook test pin it. This is a user-visible fix hiding inside the refactor: the chords work now.

Left in the page: the typewriter-scroll effect, the phone-aside focus effect, the script-choices load, the derived memos, and `content`/`currentScript` (stay by design, backlog 3.92). Page is still well over the ~600-line done-when; hooks 7+ continue from there.

Verified: `npm run typecheck`; eslint on changed files (0 errors; the page's two pre-existing `rails` warnings unchanged); `components/editor` units 53 files / 301 tests green on a quiet rerun (two earlier runs each flaked one different timing test under machine load from parallel suites); `e2e/editor-safety-net.spec.ts` 4/4 against a production build on the local stack (two-writer survival, reconnect merge, offline typing, write layers); production `npm run build` compiled and served. Full unit suite not re-run (the environment-red pattern from #1897; CI `checks` arbitrates). Backlog 3.92 updated; `npm run sync-intel` run.
