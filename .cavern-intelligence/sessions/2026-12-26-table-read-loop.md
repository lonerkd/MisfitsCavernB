# 2026-12-26 — Loop this scene and notes while the table read plays (4.14)

`components/editor/useTableRead.ts`: `start(line, { loop: true })` reads one scene (from its heading to the next) and starts it again 0.6 s after it ends, until Stop; the engine gets that scene's lines only and line indices are mapped back to the script. A loop is rehearsal, so it saves no scene timing. `components/editor/SoundPanel.tsx`: a "Loop this scene" / "Stop looping" button (shared `Button`, `aria-pressed`) beside "From this scene". No storage, no migration.

Checked: new unit test in `useTableRead.test.tsx` (loop restarts, saves nothing, Stop ends it), SoundPanel tests, `table-read-speed` (now toggles the loop), `table-read` and `sound-desktop` specs on a production build against the local stack; looked at the panel at 1280.

4.8's wardrobe from the breakdown was already built (2026-12-26, `lib/characters/wardrobe.ts`); nothing to build there without a storage rule (voice samples).

## Notes during playback (same PR, no migration)

The 4.14 "notes during playback" item looked like it needed storage. It does not: margin notes already exist (`script_annotations`, type `note`, a line index, `add_script_annotation`, read and written by the project's creator and members through `internal.can_access_script`; an agent session cannot insert). The Sound panel now shows a "Note on this line" field while a read is on; focusing it pauses the read, Add note saves the note on the line that was being read (`addAnnotation`). Unit tests in `SoundPanel.test.tsx`; `e2e/table-read-speed.spec.ts` plays, types a note and checks the row (4 repeats). So the planned 000600 migration is not needed.
