# 2026-12-20: Studio tools that overflowed a phone (3.75 item 7)

**Found:** a headless-Chromium sweep of all 57 Studio tools (every section's tools, 390 px wide, a project with a script) measured the page's own horizontal overflow. 55 were clean. Two pushed the page 100 px wide: World (`/studio/write/world`, its single-column grids sized to their widest content and the add inputs could not shrink; now `minmax(0, 1fr)` columns and `minWidth: 0` inputs) and Find (`/studio/library/find`, the segmented control with six modes sat in one unbreakable row).

**Fixed:** `SegmentedControl` (`components/ui/primitives.module.css`) now scrolls inside its own pill when the set is longer than the screen (`max-width: 100%; overflow-x: auto`, segments `flex: none`, no scrollbar), which helps every long segmented set in the suite; `WorldEditor` inputs take `minWidth: 0`. Test: `WorldEditor.test.tsx` (the five add inputs may shrink).

**Left of item 7:** the sweep measures overflow only; it says nothing of tap targets or of tools that are usable but cramped. The bottom-bar Home/Projects/Studio/Lounge/More on first paint (item 1) is still open.

**Also checked, no change:** ScriptOS rails resize (`components/editor/panelResize.tsx`) works in the production build: on a 1440 window the left rail went 300 → 390 px by drag, +16 by arrow key, back to 300 on double-click; the right rail 320 → 410 → 426 → 320.

Verified: typecheck, eslint, unit tests; local-stack build, then the same 390 px overflow sweep on World and Find returns no offenders (it returned both before the fix).
