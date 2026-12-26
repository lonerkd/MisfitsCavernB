# 2026-12-26 — PostTab on the shared controls (3.72)

Lane E. `components/studio/tabs/PostTab.tsx` (Post › Cut review and the finishing pipeline): the text buttons (Add cut, Now, Note, the pipeline's Add), the cut name and link fields, the timecode field, the note box, the department selects and the pipeline's add field moved to `Button`, `Input`, `Select` and `Textarea`. Raw controls in the file 24 → 12; the adoption baseline and design census shrank.

Left raw on purpose: the cut list's pick/lock/delete buttons, the note's time, script and resolve/delete buttons and the pipeline's remove buttons (each has its own skin and needs a look decision, as the 3.72 entry says), and the due-date field, whose overdue colour is set on the input itself.

Checked: typecheck and lint clean; tabs unit tests (35); `e2e/cut-notes.spec.ts` (with its axe scan) and `e2e/finishing-path.spec.ts` pass against a production build on the local stack; the cut review screen with the note box open was looked at in a browser (dark theme, desktop). Other themes and the phone width are for a PC lane.
