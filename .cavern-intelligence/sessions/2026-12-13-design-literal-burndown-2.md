# Design literal burn-down part 2 (2026-12-13)

DESIGN-SYSTEM-PASS §9.7 sweep, shell → ui → island → landing (the
surfaces #1192 named as next; backlog 3.72). One mechanical transform,
reviewed as a transform: lucide icon sizes to the 12/14/16/20/28 scale
(10/11→12, 13→14, 15/17/18→16, 19/22→20, 26→28; brand Mark/Viewfinder
size props untouched), the one off-voice stroke 1.6→1.5, backdrop blur
to the --blur-sm/md/lg/island ladder (filter blur untouched), CSS
transition/animation durations ≤0.6s to --dur-*, framer durations
≤0.8s to DUR.* and the expo array / cubic-bezier re-types to
EASE_EXPO / --ease-expo. Left deliberately: 0.9s entrances (Navigation,
SectionLabel, Hero), spin/pulse/orb brand motion, particle timing.

Counts (on main fd4437d): offScaleIcons 221→155, blurRadii 43→26,
bareDurations 143→106, easeLiterals 33→11, framerDurations 42→24,
iconStrokeLiterals 3→2. Lint baseline untouched.

Verified: see PR body. Owner feel-check owed: shell/island icon steps
(taskbar 18→16, palette 15→16, Plus/Bell 22→20), scrim blur 4→8px
step, disc detent 0.22→0.2s.
