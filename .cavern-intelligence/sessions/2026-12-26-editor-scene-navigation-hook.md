# Session - 2026-12-26: the editor's scene navigation in a hook (BACKLOG 3.92, hook 5)

`components/editor/useSceneNavigation.ts` now owns moving around the script: jump to a scene or a line (Preview scrolls the page, Write places the caret and scrolls the textarea), the remembered places for Alt + ← / →, and the scene and history steppers. The page keeps the global key handler and wraps the two steppers in effect events (a hook cannot return an effect event). No behaviour change; about 75 lines left the page.

**Verified:** typecheck; lint on the page shows the same three warnings as main; `useSceneNavigation.test.tsx` (jump lands on the heading and its line; stepping and walking back); against a local stack and a production build, `e2e/editor-safety-net.spec.ts` (all 6), `editor-goto-percent`, `editor-keyboard-reorder` and `editor-gutter`: 9 passed.
