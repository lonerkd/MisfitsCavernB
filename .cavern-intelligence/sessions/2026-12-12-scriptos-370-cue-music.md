# 2026-12-12 — ScriptOS 3.70 remainder 3: cue card verbs + phone form, music de-dupe + own query

Owner Dec 12 01:09 "Go", ledger order after remainder 2.

## Shipped in this PR
- **Cue card verbs**: Bible (opens the Character Bible at that
  character's profile) and First line (caret to their first spoken
  line). Mousedown is prevented so the caret never leaves the script.
- **Cue card phone form**: under 720px the margin card becomes a slim
  frosted strip at the top of the writing surface — same facts, same
  verbs (it used to vanish on phones).
- **Music own-query search**: Sound's scene music takes the writer's
  own Spotify words; Mood returns to the scene-mood query.
- **Music de-duplication**: suggestions already saved to the project
  are not suggested again, Spotify repeats collapse to one row, and
  the scene card shows one row per track even if saved twice.

## Verification
Typecheck, targeted eslint, SoundPanel + CueCardOverlay tests,
primitive-adoption + design-census locally; results on the PR's
Verified line. E2E editor-find-cast walks the cue verbs; scheduled suite.
