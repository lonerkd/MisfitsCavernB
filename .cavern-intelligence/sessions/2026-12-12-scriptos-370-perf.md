# 2026-12-12 — ScriptOS 3.70 remainder 4: S4 deeper perf + Preview stays Preview

Owner Dec 12 01:09 "Go", ledger order after remainder 3. This closes the
named 3.70 remainder.

## Shipped in this PR
- **scenePositions off the keystroke path**: heading offsets computed at
  jump/reorder time, not by uppercasing + searching the whole script on
  every character typed.
- **typedWords counts the changed span**: common prefix/suffix trimmed,
  widened to word boundaries (split/join counts honestly); a keystroke
  in a feature script no longer recounts every word.
- **Overlay layout reads**: gutter, cut-note markers and the cue card
  re-measure when lines are added/removed or the surface resizes, not
  on every keystroke.
- **Preview stays Preview**: scene/line jumps from Preview scroll the
  page to the line (`data-preview-line` anchors) instead of yanking the
  writer into Write.

## Verification
Typecheck, targeted eslint, writing-core + overlay + census tests,
production build locally; results on the PR's Verified line. E2E
editor-find-cast asserts preview anchors; scheduled suite.
