# Session - 2027-01-01: the editor page is under 600 lines (BACKLOG 3.92 closed)

Last extractions from `app/(suite)/editor/page.tsx`: the centre column's views (`EditorCenterColumn`), the find and replace bar (`EditorFindBar`), the left navigation's wiring (`EditorLeftNavWired`) and the island pill (`useEditorPill`, with the places list as the tested `uniqueLocationsOf`). Pure moves: no behaviour, copy, keyboard, focus or ARIA change. The page goes from 702 to 605 lines (it was 1,560 before hook 1). Earlier steps: hooks 1 to 9, `EditorRightRail` (#1949), `EditorDialogs` and `EditorPhoneSheets` (#1959). 3.92 is closed: the page now holds state wiring and layout only.

**Verified:** typecheck; lint on the page shows the same two warnings as main; a smoke test for each new component and a unit test for `uniqueLocationsOf`; and the editor specs against a local stack and a production build (listed in the PR).
