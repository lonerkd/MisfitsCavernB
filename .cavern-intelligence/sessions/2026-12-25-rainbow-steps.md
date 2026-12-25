# Session - 2026-12-25: Rainbow's hue turns in steps (BACKLOG 3.55, phone-cost check)

`--mc-hue` is a registered, inherited property animated on the root, so every frame re-styled the whole tree. **Measured** in Chromium emulating a 393 px phone at 4x CPU slowdown, the dev server's landing page, 6 s after it settled (Performance metrics): Paper 0.93 s of style recalculation (1274 recalcs, 0.7 ms each); Rainbow linear 4.38 s (165 recalcs, about 26 ms each); Rainbow in 70 steps 2.46 s. So the hue's own cost fell from 3.45 s to 1.53 s, about half; the whole cycle still takes 14 s, now in 5° jumps five times a second.

**Changed:** `animation: mc-hue-turn 14s steps(70) infinite` in `app/globals.css`; a test in `rainbow-contrast.test.ts` keeps it stepped.

**Not verified:** a real phone (this is a desktop Chromium with emulated size and throttling, against a dev build, so absolute numbers are inflated; the ratio is the point); whether 5° steps are visible as flicker on the accent. If they are, `steps(140)` halves the jump for twice the work. **Left:** a bigger saving needs the hue to stop being inherited by the whole tree (the accent variables would move to the few elements that show the wash).
