# 2026-12-24: Rainbow reads at every hue (BACKLOG 3.55)

Rainbow turns its hue all the time. At 64% lightness the accent fell to 3.16:1 on the darkest surface when the turn reached blue, so a one-moment scan passing proved nothing. The four hue-driven text colours are 72% now; `lib/themes/rainbow-contrast.test.ts` measures all 360 hues (4.5:1 or more on solid surfaces and against `--on-accent`).

**Not covered:** text on an accent-tinted fill (about 3.9:1 at blue) and on the translucent surfaces over the moving wash; the animation's cost on a phone.

**Verified:** see the PR's Verified line.
