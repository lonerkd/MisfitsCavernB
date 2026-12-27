# 2026-12-26: the Assembly list panel (BACKLOG 3.51, slice 20)

- **Built, no migration:** an Assembly list on Post › Editorial handoff (`components/studio/post/AssemblyList.tsx`, on the finished `lib/studio/assembly.ts`): the takes the script supervisor circled, in script order, with scene, shot, take, slate, lines and length; a status line (count, run time, takes with no length, scenes with none circled); Print suite (PDF, CSV) and a plain *Marker list* (.txt, timecode estimated from logged lengths from 01:00:00:00). It reads the supervisor's records; nothing is written to a cut.
- **One hook per record kind on a page:** `EditorPackagePanel` already subscribes to `scriptNotes`; a second `useSettingsList('scriptNotes')` made the Studio fail ("cannot add postgres_changes callbacks after subscribe"). The panel now passes its takes down. That also broke `editor-package.spec.ts` while I was building it; both pass.
- Tests: `e2e/assembly-list.spec.ts` (list order, status line, marker list, CSV header). Looked at at 390 px (no sideways scroll) and desktop.
- **Left in slice 20:** the revision proposal card, the numbered send and the package card (the logic is built; screens not).
