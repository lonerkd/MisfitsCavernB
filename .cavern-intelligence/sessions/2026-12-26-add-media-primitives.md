# 2026-12-26 — The Library's add forms on the shared controls (3.73, Wave 2)

`components/studio/media/AddMedia.tsx`: Upload, Add link (Add, Cancel, Add pins), Add note (title, text, Cancel, Add note) and the upload queue's retry and dismiss buttons now use the shared `Button`, `Input`, `Textarea` and `IconButton`. The hidden file input stays raw (it has no skin). Raw controls 733 → 727 in the census and the adoption baseline.

Looked at before and after at 1440 and 390 (new `e2e/library-add-forms.spec.ts`, `SHOTS=<dir> SHOT_LABEL=before|after`): same layout; the controls are slightly taller and the note field now shows the shared character counter, so the button row got a 16 px top margin to clear it.

Not done here: the other Wave 2 files (BoardsPanel, ShotDesigner, Capture, YourDay), one per PR.
