# 2026-12-12 — ScriptOS: fixes from the owner's walk of the editor

The owner's walk of the editor (as himself, look only) found the editor opening on an empty "Untitled Script" with 0 scenes for several seconds, a save on open with no edit, a top bar of about fifteen controls, a story map of codes ("E/N", "I/?"), unlabelled colour bars and repeated name chips, a title page dated today, and the Tools panel's last tab cut off. This PR fixes those.

- **Loading frame until the script is in** (`useScriptOpening` returns `settled`; the page renders the route's `EditorLoading` while there is no script and the first open has not finished, success or failure). A failed open still settles, so the editor and its error toast show.
- **No save on open** (`useScriptSaving`): autosave keeps what the server already holds for the open script (what it opened with, then each save) and skips when content and title match it. Save now no longer triggers a second autosave either. Tests: opened-only writes nothing; one save per change.
- **Top bar** (`EditorHeader`): Find, Add a note, the Tools panel and More on the bar; Character bible, Dual dialogue, Focus mode, Lock this revision and Keyboard shortcuts in the More menu (Escape or a tap outside closes it). Export and More share one menu row helper. "Draft Mode" no longer wraps or cuts. The title field sizes to the title. e2e specs that opened the Character Bible or looked for Lock Revision now go through More.
- **Story map** (`EditorLeftNav`, `sceneCardLabel`, `uniqueSpeakers` in `lib/scriptos/sceneVisuals.ts`): place, then "Ext · Night" (the time as the heading writes it) and up to three people, each once ("MAYA" and "MAYA (V.O.)" were two chips), words per scene in words; the unlabelled length bar is gone and the active scene's edge is the accent.
- **Title page date** (`withScriptTitle`): an unfilled draft date is the day the script was last saved, not today.
- **Tools panel tabs** (`TabStrip` gains `fill`): the four tabs share the panel's width as words; with icons the last one ran off.
- Census: rawButton 973→972, offScaleSpacing 852→849, offScaleIcons 479→478. Budget: /editor 597.7 of 598 kB.
- Fixture title in `EditorHeader.test.tsx` changed to a neutral one.

Not verified on a real phone or by the owner on a real screen (Chrome was not connected; the Vercel preview asks for sign-in). The three e2e specs touched (`phases`, `reading-corrections`, `editor-find-cast`) need the local Supabase stack, which this container cannot start; they are in `backlog-detail.md` 3.70.
