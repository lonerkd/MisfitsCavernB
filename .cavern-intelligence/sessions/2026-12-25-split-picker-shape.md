# 2026-12-25: the split-pane picker follows the pack shape (3.80 B)

`surfacesFor(projectId, shape)` in `lib/split/core.ts` drops Studio surfaces whose tool the project's pack hides (through `placeShown`); the split page passes the active project's shape (`shapeForProject`). Suite and Write surfaces always show. Test in `lib/split/core.test.ts`. The Everything sheet lists app-level places and the brain's controls already skip hidden tabs, so neither changed; 3.80's "Left from B" says so.

Verified: typecheck, eslint and `vitest run lib/split` (54 pass). Not verified: a person looking at the picker for a Notes project in a browser.
