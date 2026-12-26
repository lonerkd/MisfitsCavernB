# 2026-12-26 — Loop this scene in the table read (4.14)

`components/editor/useTableRead.ts`: `start(line, { loop: true })` reads one scene (from its heading to the next) and starts it again 0.6 s after it ends, until Stop; the engine gets that scene's lines only and line indices are mapped back to the script. A loop is rehearsal, so it saves no scene timing. `components/editor/SoundPanel.tsx`: a "Loop this scene" / "Stop looping" button (shared `Button`, `aria-pressed`) beside "From this scene". No storage, no migration.

Checked: new unit test in `useTableRead.test.tsx` (loop restarts, saves nothing, Stop ends it), SoundPanel tests, `table-read-speed` (now toggles the loop), `table-read` and `sound-desktop` specs on a production build against the local stack; looked at the panel at 1280.

4.8's wardrobe from the breakdown was already built (2026-12-26, `lib/characters/wardrobe.ts`); nothing to build there without a storage rule (voice samples).
