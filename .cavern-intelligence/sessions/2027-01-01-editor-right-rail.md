# Session - 2027-01-01: the editor's right rail wiring in its own component (BACKLOG 3.92)

`components/editor/EditorRightRail.tsx` now holds the wiring of the right rail: the error boundary, the panel switcher and every panel's props (analytics, reading, breakdown, sound, notes, references and the rest), with the four lazily loaded panels it alone uses. The page passes its state in as props. A pure move: no behaviour, copy, keyboard, focus or ARIA change. The page goes from 963 to 830 lines. No open pull request touches the editor files (#1936 to #1943 checked) and there is no Duet branch on the editor page.

**Verified:** typecheck; lint on the page shows the same two warnings as main; `EditorRightRail.test.tsx`; and the editor specs against a local stack and a production build (listed in the PR).
