# 2026-12-05 — Highland import (wishlist 4.9)

**What:** the editor's Import takes a `.highland` file. Highland's maker documents the format as a Zip of a TextBundle whose `text.fountain` (or `.markdown` / `.txt`) holds the document's text; `lib/scriptos/highland.ts` reads the Zip's directory, inflates that one entry with the browser's `DecompressionStream('deflate-raw')` (no Zip library added) and hands the text to the Fountain importer. A file that is not a Zip, or holds no script text, gets a toast that says which.

**Files:** `lib/scriptos/highland.ts` (+ test, with a small Zip writer for stored and deflated entries), `components/editor/useScriptFiles.ts`, `EditorLeftNav.tsx` (the file picker accepts `.highland`); `e2e/editor-highland-import.spec.ts` (builds the file with the system `zip`, imports it, the script opens and is saved as "Harbour").

**Verified:** typecheck, lint, unit tests, the spec against the local stack (passed), the imported script looked at in the editor at 1400 px.

**Not verified:** a file saved by Highland 2 itself; the owner has none, and none is published. Peter asked to go ahead without one (2026-12-05).
