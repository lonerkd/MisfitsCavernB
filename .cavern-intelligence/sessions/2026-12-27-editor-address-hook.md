# Session - 2026-12-27: the editor's address and split-pane handling in a hook (BACKLOG 3.92, hook 8)

`components/editor/useEditorAddress.ts` now owns what the address and the split-screen pane ask of the editor: the other pane following the caret's scene, `?scene=` (and `&read=1`), `?line=`, `?panel=` and `?note=`, and the Studio pane opening a script or a scene here. Each parameter is still read once on first load. No behaviour change; the page goes from 1,166 to 1,103 lines, and the `setShowRightSidebar` missing-dependency warning on the page is gone (lint baseline shrinks by one).

**Verified:** typecheck; lint on the page shows two warnings where main has three; `useEditorAddress.test.tsx` (5 tests: scene, line clamped, panel on desk and phone, note, unknown panel); the editor specs that open by address against a local stack and a production build (listed in the PR).
