# 2026-12-21 — P4 slice 2: makeup looks and rehearsals can be corrected in place

The makeup and rehearsal logs were add-and-delete only and blank when empty. They now use `RecordInlineEdit` (Edit button, saves through the view's own `save`, so links such as scene, person and place ids are kept) and an empty state. `RecordRowActions` now holds the Edit and Delete buttons for all four logs. Left: slice 3 (Extras, Stills, Editorial, Spotting, VFX, Claims empty states and print).

Verified: tsc, eslint, design census (refreshed, it shrank); production build on the local stack and `e2e/report-logs-edit.spec.ts` (rehearsal: empty state, schedule, edit in place, persists after reload; the sound and camera tests pass too). Not run in a browser: the makeup edit (same component, character field is a link picker).
