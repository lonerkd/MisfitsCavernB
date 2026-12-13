# Design literal burn-down part 3 — app/ surfaces (2026-12-13)

DESIGN-SYSTEM-PASS §9.7 sweep, the app/ surfaces #1198 named as left
(backlog 3.72). One mechanical transform across 25 app/ files, reviewed
as a transform: lucide icon sizes to the 12/14/16/20/28 scale
(9/10/11→12, 13→14, 15/18→16, 26→28; Avatar/PixelLoader and display
32/40 glyph sizes untouched — only lucide-imported tags plus the
FormatIcon/Icon holders), the one off-voice stroke 2.5→2, backdrop blur
to the --blur-sm/md/lg/island ladder (filter blur untouched), CSS
transition durations ≤0.5s to --dur-*, framer durations ≤0.8s to DUR.*
and the expo array re-types to EASE_EXPO (lib/ui/motion.ts). Left
deliberately: 0.9s entrances (auth, portfolio), the 0.7s portfolio
cover zoom, the 1.2s auth-slide loader, brand/display sizes, particle
timing.

Counts (on main 250f3f2): offScaleIcons 155→131, blurRadii 26→17,
bareDurations 106→69, easeLiterals 11→4, framerDurations 24→12,
iconStrokeLiterals 2→1; every other census count held. Lint baseline
untouched.

Verified: see PR body. Owner feel-check owed: app/ icon steps (status
glyphs 10→12, Lock 9→12, path icons 18→16), portfolio Bible scrim blur
40→28px step, auth/portfolio entrance timing steps (0.8→0.5s).
