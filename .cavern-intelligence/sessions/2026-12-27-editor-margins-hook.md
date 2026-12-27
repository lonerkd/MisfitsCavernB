# Session - 2026-12-27: the editor's margins in a hook (BACKLOG 3.92, hook 9)

`components/editor/useEditorMargins.ts` now owns what sits beside the script's lines: the cut notes pinned to lines (and opening one from the Studio pane or `?note=`), the left margin's story time, shoot day and cost, and the cue card for the character the caret is on, with the cue card's two verbs. The text, the caret and the film-graph reads stay in the page. No behaviour change; the page goes from 1,103 to 1,023 lines.

**Verified:** typecheck; lint on the page shows the same two warnings as main now has; `useEditorMargins.test.tsx` (4 tests: no card off a cue, the card on a cue, the name-to-id map, the two verbs); the editor specs that read the gutter, the cue card and the cut notes against a local stack and a production build (listed in the PR).
