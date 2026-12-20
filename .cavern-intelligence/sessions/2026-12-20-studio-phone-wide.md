# 2026-12-20: Studio tools that overflowed a phone (3.75 item 7)

**Found:** a headless-Chromium sweep of all 57 Studio tools (every section's tools, 390 px wide, a project with a script) measured the page's own horizontal overflow. 55 were clean. Two pushed the page 100 px wide: World (`/studio/write/world`, the add rows' inputs had `flex: 1` without `minWidth: 0`, so they could not shrink below their default width) and Find (`/studio/library/find`, the segmented control with six modes sat in one unbreakable row).

**Fixed:** `SegmentedControl` (`components/ui/primitives.module.css`) now scrolls inside its own pill when the set is longer than the screen (`max-width: 100%; overflow-x: auto`, segments `flex: none`, no scrollbar), which helps every long segmented set in the suite; `WorldEditor` inputs take `minWidth: 0`. Test: `WorldEditor.test.tsx` (the five add inputs may shrink).

**Left of item 7:** the sweep measures overflow only; it says nothing of tap targets or of tools that are usable but cramped. The bottom-bar Home/Projects/Studio/Lounge/More on first paint (item 1) is still open.

**Also checked, no change:** ScriptOS rails resize (`components/editor/panelResize.tsx`) works in the production build: on a 1440 window the left rail went 300 → 390 px by drag, +16 by arrow key, back to 300 on double-click; the right rail 320 → 410 → 426 → 320.
