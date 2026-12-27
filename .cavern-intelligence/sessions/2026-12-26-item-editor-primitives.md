# 2026-12-26 — The item editor on shared controls, and the card that lost its typed fields (3.73)

`components/film/ItemEditor.tsx`: its name, typed-field, free-field inputs, the long-text area, the select and the Save, Cancel, Add, remove and Remove buttons now use the shared `Input`, `Textarea`, `Select` and `Button`; the file's private `input` and `button` styles are gone.

**A real bug found while writing the spec.** `components/film/EntityCard.tsx` read the project's format from `project.type`, but the database column is `project_type` and no loader sets `type`, so a music project's track card showed only its name and one free field, none of the pack's typed fields (Status, Tempo, Length…). It now reads `project.project_type ?? project.type`, as `ThingsPanel` does. The other readers of `project.type` are listed in `backlog-detail.md` (3.73), not fixed here.

New `e2e/item-editor.spec.ts`: opens a track from the Things panel, edits tempo and status (typed fields), adds a field of its own, saves, and reads the row back. It passes on the local stack and the form was looked at (one even column of controls, Save / Cancel / Remove row).
