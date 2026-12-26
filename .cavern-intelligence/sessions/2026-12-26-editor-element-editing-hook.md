# Session - 2026-12-26: the editor's element editing in a hook (BACKLOG 3.92, hook 6)

`components/editor/useElementEditing.ts` now owns the element tools: placing the caret after an edit, insert and set an element, expanding a stash `;word`, cycling the line's element (Tab and the phone strip's button), toggling dual dialogue and normalizing the formatting. The text and its setter stay in the page. The page's scene-heading block (`scenesList`, `currentSceneIdx`, `sceneHeading`) moved up above the hook call because the hook reads the heading. No behaviour change.

**Verified:** typecheck; lint on the page shows the same three warnings as main; `useElementEditing.test.tsx` (4 tests: empty normalize, dual dialogue without a character, insert a scene and focus, a word that names no snippet); the editor specs that drive Tab, insertion and snippets against a local stack and a production build (listed in the PR).
