# Redo coverage — Shift+Z wherever the inverse is exact (2026-12-13)

Shift+Z / Ctrl+Shift+Z (`lib/os/undo.ts`) only re-applied the two actions that
declared a redo (brief answers, hub task toggle). Now every `pushUndo` site
whose re-apply is an exact inverse of its undo, from the same captured data,
declares one:

- **31 direct sites**: scene-timeline move, scene-reference / character-look /
  scene-reference unlinks, breakdown untag, casting cast/reopen/clear
  (board + script), hub task field, festival + deal removal, candidate
  removal, board item patch, transcript-line removal, call-sheet field and
  call clear/change/add (the conditional `revert*` helpers run swapped, so a
  change since still refuses), location patch, expense mark-paid, beat
  deletion, stripboard move / status / whole-day move / auto-schedule
  (conditional writes both ways; a partial auto-schedule redo leaves the
  scenes that moved again with a fresh undo of their own), settings-list
  save (the captured diff re-applied), shot deletion, checklist-task
  deletion, post-note resolve/reopen, draft-version deletion, scene
  colour/note.
- **42 of 43 `undoableDelete` sites**: `undoableDelete` gained an opt-in
  `redoAfter` — how the screen takes the restored rows off again. Redo
  re-runs the same `remove` on the same ids, then `redoAfter`; Undo's
  `after` is never run on redo. A held stored file is held again before the
  redo delete, so letting the entry go afterwards still purges it; a redo
  delete that only queues refuses. `ItemEditor` is the one site without:
  its only local removal is `onRemoved` (reload + close the card), which
  would close whatever card is open when Shift+Z is pressed.
- **Redo failure now mirrors undo**: a refusal drops the entry (and runs
  `onForget`); any other failure keeps it on top for one retry. The failure
  count resets on a successful undo/redo.

Skipped, on purpose: the labour-lines sync (`LabourSection`) — re-running
the sync would mint new budget-line ids the captured undo cannot remove,
and its plan snapshot can be stale by redo time, so there is no exact
inverse to declare. Actions with no undo at all (checklist toggle,
candidate status, casting set from the script) were left as they were;
this pass only adds redo where undo already exists.

Verified: `npm run typecheck`, `npm run lint` (no new suppressions),
targeted vitest (`lib/os/undo.test.ts`, `lib/os/undo-rows.test.ts`,
`components/audio/SceneTimeline.test.tsx` — new cases for redo retry/refusal,
delete redo + file re-hold, and the timeline move's redo wiring), full
`npm run test` (5,653 passed; 3 five-second timeouts on this 1.5-CPU box
while lint ran alongside — the two captured, corpus and matroska, pass on
re-run, matroska at 5.3s against its 5s limit; neither file is touched
here), `npm run build`. `e2e/studio-undo.spec.ts` gained Shift+Z
assertions (stripboard move redone and re-undone; a deleted budget line
deleted again by redo and brought back whole by undo) — not run here, no
local stack in this session. No migrations, no script data touched.
