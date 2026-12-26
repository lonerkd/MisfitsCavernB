# 2026-12-26 — The shot designer on the shared controls (3.73, Wave 2)

`components/studio/shots/ShotDesigner.tsx`: the Shot button, the frame, draw-arrows, move earlier and later, delete and close icon buttons, the Clear arrows and Use framing buttons, and the lens field moved to the shared `Button`, `IconButton` and `Input`; the draw-arrows toggle keeps `aria-pressed` and shows the filled tone while on. Kept as they are, because their skin carries meaning: the status pill, the camera tile, the size, angle, movement and lens chips (pressed state), the "From the script" link, and the compact tag input and description box on the card. The unused `.lens` rule left `shots.module.css`.

Looked at before and after at 1440 and 390 (board and camera dialog, `SHOTS=<dir> SHOT_LABEL=before|after` in `e2e/shot-designer.spec.ts`): same layout; the Shot button and the icon row are slightly larger. `shot-designer` (with axe) and `storyboard-marks` pass.

Left: YourDay (a casting surface; no open PR touches it).
