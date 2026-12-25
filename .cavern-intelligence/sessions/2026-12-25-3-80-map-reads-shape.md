# 2026-12-25: 3.80's "left from B" list corrected (no product change)

`components/path/ProjectPathMap.tsx` reads the project's pack shape (`shapeForProject` through `packLens`), so the Map is not among the surfaces that list a hidden tool by its film name. A search of `lib`, `components` and `app` finds `shapeForProject` and `usePackShape` only in the Studio page, its sections and tabs, and the Map. What still reads the tab list: the split-pane picker, the island's Everything sheet and the brain's next-ups.

**Verified:** docs only; `npm run sync-intel`, see the PR's Verified line.
