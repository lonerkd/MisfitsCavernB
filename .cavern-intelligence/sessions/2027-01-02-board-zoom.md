# 2027-01-02 — The board canvas zooms and pans (3.80 D)

The mood board was one fixed 16:10 surface. It now zooms from 100% to 300% in half steps (Zoom out, Zoom in, Fit the board) inside a scrolling window (80dvh). Cards, frames, pins and lines are all percentages of the board, so zooming only changes how wide the board is drawn: nothing saved moves, and a drag at 200% saves the same percentage it would at 100%. A mouse or pen dragging the empty board pans it; a finger scrolls the window (cards and frame labels keep their own drag). The level is a device preference (`mc_board_zoom`), not part of the board. Who may edit is untouched (still `canEdit`; the per-person grants are another thread's).

- `lib/studio/canvas-zoom.ts` (+ test), `components/studio/boards/BoardsPanel.tsx`, `boards.module.css`.
- `e2e/board-zoom.spec.ts`: at 200% the canvas is twice as wide, a far card drags by about 4 percent for 100 px, the level survives a reload, Fit puts it back. Passes on the local stack. Looked at 1200 and 390 px.
- Left of D: frames do not nest, person cards draw no lines, a branch from the open card has no parent to fold into.
