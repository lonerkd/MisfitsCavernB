# 2026-12-21 — P4 audit, slice 1: report logs can be corrected in place

**Audit (the 43 Production views, by what the role can do in them):** the records tools share `useSettingsList` (errors told, Ctrl/⌘ Z undo, offline queue, per-craft write rights), so the differences are in the views: the camera, sound, makeup and rehearsal logs could only add and delete (a typo or a changed call time meant retyping the record on set) and showed nothing when empty. Most others already edit; several lack an empty state and print. The ranked list and the order of slices are in backlog P4.

**Built:** `RecordInlineEdit` (one small form over a record's fields, saves through the view's own `save`, stays open on a refused save), used by the Sound and Camera reports with an Edit button and an empty state. Makeup and Rehearsal are slice 2.

Verified: component tests (`RecordInlineEdit` 2), tsc, eslint, design census; production build on the local stack and `e2e/report-logs-edit.spec.ts` (empty state, log, edit in place, still there after a reload, for Sound and Camera), screenshot looked at.
