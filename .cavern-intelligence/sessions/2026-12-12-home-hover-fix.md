# Home hub hover fix (owner Dec 12)

"The ui around this on hover is buggy" (ScriptOS/Studio/Lounge cards).
Cause: ModuleTile colours arrive as var(--token); hex-alpha suffixes
(var(--accent)30) are invalid CSS, so every hover declaration (border,
glow, shadow ring, preview divider) dropped on hover — border vanished
(2px layout shift), shadow snapped (not in transition). Same pattern in
PipelineStage. Fix: color-mix tints, box-shadow in transition, resting
shadow transparent so it can animate. JobCards audited: craftColor is hex,
suffix valid there. Test pins the pattern out of landing tiles.
