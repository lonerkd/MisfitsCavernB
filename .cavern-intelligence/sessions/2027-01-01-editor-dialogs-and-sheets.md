# Session - 2027-01-01: the editor's dialogs and phone sheets in their own components (BACKLOG 3.92)

`components/editor/EditorDialogs.tsx` holds the version diff and compare dialogs, the completion menu, the title page and character bible dialogs, the story interview and Go to scene (inside the error boundary). `components/editor/EditorPhoneSheets.tsx` holds the phone's scripts, view, tools and More sheets. The page passes its state in as props. A pure move: no behaviour, copy, keyboard, focus or ARIA change. The page goes from 830 to 701 lines. No open pull request touches the editor files.

**Verified:** typecheck; lint on the page shows the same two warnings as main; a smoke test for each component; and the editor specs against a local stack and a production build (listed in the PR).
