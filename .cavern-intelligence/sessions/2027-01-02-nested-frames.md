# 2027-01-02 — Frames nest (3.80 D)

A frame drawn inside another frame is now nested in it: dragging the outer frame's label, or moving it with the arrow keys, carries the inner frames (at any depth) and the cards of every frame in the tree, by the same step. Nesting is the frames' geometry (an inner frame lies fully inside, and is smaller), so no column or migration: `nestedFrames` and `moveFrameTree` in `lib/studio/canvas.ts`. A card dropped in the overlap still belongs to the smallest frame. The drag preview moves the inner frames too.

- `lib/studio/canvas.test.ts` (nesting at depth, moving the tree), `e2e/board-nested-frames.spec.ts` (outer and inner frame and a card in each; five arrow presses move all four rows by the same 5 percent). `e2e/board-canvas.spec.ts` and `board-zoom.spec.ts` still pass.
- Left of D: person cards draw no lines (people are not entities), a branch made from the open card has no parent to fold into.
