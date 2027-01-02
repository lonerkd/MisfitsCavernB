# Editor: the Board and Outline views load when opened

Measured with `scripts/bundle-attribution.mjs` (`BUNDLE_STATS=1 npm run build`, clean `.next`), same base commit before and after, webpack build.

**/editor first load: 649.8 kB gz to 640.1 kB gz (9.7 kB, 1.5%).** `components/editor` 71.7 to 66.7 kB. `/editor`'s budget ceiling goes from 670 to 660 kB.

`EditorCenterColumn` now loads `BoardView` and `OutlineView` (one file, `EditorCenterViews.tsx`, with the story structure picker it pulls in) through `lazyPanel`. Each renders only while it is the open view, so Write (the default) and Preview never fetch them; the first switch to Board or Outline is one chunk fetch, with the lazy loader's offline note if there is no signal. Props, state (drag, filter, scene notes) and keyboard handling are unchanged: they live in the page, not the views.

Verified: 65 editor test files (334 tests), `tsc --noEmit`, `npm run build`, `npm run budget`. Not verified: a real phone or a slow connection.
