# 2026-12-12 — ScriptOS overhaul S4: long-script navigation + Write perf (3.70)

Owner Dec 12 00:03 "K cont". S3 landed #1117.

## Audit correction
The parse cascade was already deferred (`useDeferredValue(content)`); the
per-keystroke cost lived in the Write highlight layer: every line div
re-rendered per keystroke, `annotationsByLine` rebuilt per render, and
`content.split` per render. Navigation was already rich (scene list,
GoToScene, scene chords, phone prev/next) — the gaps were searching the
184-scene map, the map not following the caret, and no sticky scene name.

## Shipped in this PR
- `HighlightLine` memoised; `annotationsByLine` + `contentLines` useMemo;
  draft object only reaches the caret's line. A keystroke re-renders the
  edited line and the caret's old/new lines, not the script. Test-pinned.
- Sticky scene context in the Write strip: "Sc 12 / 184 · INT. …" always
  named while scrolling a long script.
- Story Map jump field (>12 scenes): type a number or place, map narrows,
  Enter jumps to first match, Escape clears.
- Story Map follows the caret (`scrollIntoView block: nearest` on scene
  change); scene rows `content-visibility: auto` in their own scroller.
- E2E: sticky context asserted in editor-gutter.

## Verification
Typecheck, lint, targeted tests, build locally before push; results on the
PR's Verified line. E2E runs in the scheduled suite.
