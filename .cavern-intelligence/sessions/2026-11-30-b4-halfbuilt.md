# Half-built items finished (editor, breakdown, boards, characters, search)

Branch `claude/b4-halfbuilt`. No migration. One commit each.

- **Preferences**: `ToolIntro` and the phase suggestion's "Not yet" save a whole list; after a failed (or unfinished)
  read of `ui_prefs` the list was empty, so saving erased the stored one. Neither is offered until the read succeeds.
- **Compare versions**: another script of the project on either side; each scene shows the page it starts on and how that
  moved (screen and printed report). (One commit for both.)
- **Export**: a screenplay as RTF or a self-contained web page (`lib/scriptos/screenplay-files.ts`).
- **Breakdown**: element report and location report (`lib/studio/breakdown-reports.ts`), Print / PDF and CSV.
- **Mood boards**: pins print and show in the slideshow (Studio and shared page).
- **Characters**: people who cannot shape the project see cards, arcs and relationships with no edit controls.
- **Search**: with nothing typed, the last five commands lead (this device; never sign out), so Enter repeats the last.
- **Removed**: `CharacterDepthPanel` / `ArcTimeline` (mounted nowhere, saved nothing) and the unused `useEditUndo`.

Verified: `npm run typecheck`; `npm run lint` (no errors after one fix, 7 warnings); vitest on the related folders
(components progress, characters, editor, studio, boards, ui; lib scriptos, studio, os, print, characters): 237 files passed,
2 skipped; 1799 tests passed, 25 skipped. Not verified: nothing was looked at in a browser; no e2e run; the
RTF has not been opened in a word processor; the reports and pins have not been printed on paper or to PDF.
The full test suite and `npm run build` were not run.

## After code review (on `claude/b4-batch`)

Fixed, each with a test: notes and boneyard inside lines or over several lines are taken out of the RTF, web page,
subtitle and screenplay PDF exports (`lib/scriptos/private-text.ts`); a cue keeps its extension with the dual caret;
Compare reads the project's scripts when it opens and when one is picked, unsynced edits included, and asks for one
instead of comparing a version with itself; printed pins match the board's card layout; the casting board shows roles as
unknown, with no casting and no sheet, until the castings are read; the element and location reports wait for their
lists; the location CSV has address, status and cast; `useCanShape` refuses crew of a private project.
Still printing inline notes: the exports of the other formats (video, prose, game, podcast and the like) and the
shooting-script PDF's siblings that were not checked here.
