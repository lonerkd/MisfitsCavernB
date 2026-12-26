# 2026-12-26 — the editor page loses its rename and sound handlers (3.92)

Two more parts of `app/(suite)/editor/page.tsx` moved into hooks that own them, with no change to what the editor does: `components/editor/useScriptRenames.ts` (renaming a character or a place: the graph row first, every cue or heading in the text as one edit, then the project's other scripts, with the same messages) and `components/editor/useWritingRoomAudio.ts` (the project's sound references, read once per project, and played by kind). The page went from about 1,560 to 1,490 lines. The two `any` suppressions moved with the audio list (one inline in the hook, the page's entries pruned from `eslint-suppressions.json`), because the panels it feeds each read their own shape of the row.

Verified: typecheck, lint, the two new tests (7 cases: cues and headings renamed with their counts, a taken name refused, a graph refusal leaving the text alone, other scripts that kept the old name, a record left behind; references read and cleared on failure, each kind played its way), the full vitest suite in the pre-push hook, and the editor's browser specs on a fresh local stack in CI (`editor-safety-net`, `character-rename`, `location-rename`).

Left (3.92): formatting and insertion, import, autocomplete and navigation handlers, then the text and open script.
