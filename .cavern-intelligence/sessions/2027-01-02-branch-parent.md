# 2027-01-02 — A branch from an open card folds back somewhere (3.80 D)

"Branch from here" on an open card used to start a board with no parent, so Fold back in had nowhere to go. It now asks for the boards that hold the thing as a card (only the ones the person can see, through the database's own access) and makes the oldest open one (a top-level board before a branch) the parent; with none, the branch starts parentless as before. A branch keeps its parent's access, as it always has.

- `parentBoardFor` in `lib/studio/canvas.ts` (+ tests), `parentBoardOf` in `lib/studio/canvas-api.ts`, `components/film/EntityCard.tsx`. No migration.
- `e2e/branch-from-card-parent.spec.ts`: a board holds a track; branching from the track's open card sets the new board's `parent_board_id`. `e2e/board-canvas.spec.ts` still passes.
- Left of D: person cards draw no lines (people are not entities: a migration and a design call, so it waits).
