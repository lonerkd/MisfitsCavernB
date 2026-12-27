# 2026-12-26 — Transcript panel on the shared controls (3.73)

`components/studio/media/TranscriptPanel.tsx`: the Paste, Dictate, Copy, Add, Add lines and Clear buttons, the remove icon, the three line fields, the search box and the paste textarea moved to the shared controls. Kept as they were: the timecode link and the star, whose skin carries the playing and picked states. Looked at 1440 and 390 px, before and after (`SHOT_LABEL` and `SHOTS` in `e2e/transcripts.spec.ts`): same layout; buttons and fields are a little taller. The census and the adoption baseline are rewritten smaller.

Before and after screenshots (1440 and 390) were taken with the transcripts spec and looked at: same layout, controls slightly taller.
