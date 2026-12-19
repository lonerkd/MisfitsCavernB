# Design literal burn-down by surface (2026-12-13)

DESIGN-SYSTEM-PASS §9.7 sweep, hub → studio → editor → lounge (plus
projects): duration literals to --dur-*, framer durations/ease array to
DUR/EASE_EXPO (lib/ui/motion.ts), backdrop blur radii to the --blur-*
ladder, lucide icon sizes to the 12/14/16/20/28 scale (11→12, 13→14,
15/17/18→16, 19→20; Avatar/other size props untouched — only
lucide-imported tags), off-voice icon strokes to 1.5/2. Census gains
shrink-only ratchets easeLiterals / framerDurations /
iconStrokeLiterals. Counts: offScaleIcons 445→225, blurRadii 66→44,
bareDurations 158→147; new baselines easeLiterals 36, framerDurations
42, iconStrokeLiterals 3 (shell/ui/island/landing are the next
surfaces). Lint baseline untouched.

Verified: see PR body. Owner feel-check owed: icon size steps in
Studio/Editor (11px glyphs now 12, 18 now 16) and blur ladder steps.
