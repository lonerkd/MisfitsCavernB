# 2026-12-12 — Editor core bugs: Write garble, board/outline, revision restore, autosave flush

Owner-approved Dec 12 bug-hunt fixes, part A (editor core). No script data
touched, no migration.

## Shipped
- **Write garble (P0).** `::selection` now keeps glyphs transparent
  (`color`/`-webkit-text-fill-color: transparent`, no text shadow), so a
  selection no longer paints a second copy of the text over the highlight
  layer. Both layers reserve the same scrollbar gutter
  (`scrollbar-gutter: stable`; the highlight layer scrolls with
  `overflow-y: scroll`, and on a phone both go barless/gutterless together),
  so they wrap at one column. Scroll sync is a layout effect on
  mount/content/geometry plus a `ResizeObserver`, not only `onScroll`.
  Scene/line/note jumps and typewriter mode read the highlight line's real
  `offsetTop` (`lineScrollTop`) instead of `(line - 3) * lineHeight`, which
  ignored page padding and wrapped lines; `jumpToScene`'s caret line was
  also off by one. Typewriter only scrolls while the writer holds the caret.
- **Board/Outline.** Entrance stagger capped at 12 steps (scene 184 waited
  7.4 s / 5.5 s and read as missing). Scene line ranges precomputed in one
  pass (`sceneLineRanges`) instead of `findIndex`/`indexOf`/`slice` per
  scene per render. Board note field is 16 px on desk as on phone (the phone
  rule forced 16 px anyway, so the card layout jumped between them).
- **Revision Restore.** The empty-snapshot guard, pluralised counts and
  confirm landed in #1177 (panels C1) while this PR was in CI; the merge
  keeps that inline confirm and this PR's half — Restore applies through
  `applyWholeText`, so it is one undo step as its toast promises.
- **Autosave flush-before-switch.** `useScriptSaving.flushSave()` cancels the
  2 s debounce and saves the pending text now (joining an in-flight save,
  looping if text changed mid-save). Every switch path goes through
  `useScriptOpening.handleLoadScript`, which awaits it: on-device-only still
  switches with a toast (`getScript` prefers that copy); a save that stored
  nothing blocks the switch and says why. Unmount flushes too.

## Verified
- Unit: new/extended tests for selection colour + gutter census,
  `lineScrollTop`, stagger cap, `sceneLineRanges`, `revisionSize`,
  `flushSave` (immediate, no double-save, device/failed, unmount) and the
  switch gate (failed blocks, device switches, clean switches silently).
- e2e: `editor-safety-net.spec.ts` gains a Write-alignment case (selection
  colour transparent, layer client widths equal, highlight follows a
  programmatic scroll) for the local-stack run.
- Full local checks recorded in the PR's Verified line.

## Not verified
- The owner's own 184-scene script on his device (selection drag, jump from
  Board, phone rotation) — the geometry is pinned by tests, the feel is his
  to confirm. No production script data was read or written.
