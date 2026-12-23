# 2026-12-07 — hub task and milestone deletes can be undone

The project hub's task and milestone deletes now go through `undoableDelete` (Undo toast, row restored under its own id) instead of a
"cannot be undone" confirm. The crew and festival removes called a bare `confirm` (the browser's); they now use `useConfirm()` (RULES 3).
Not verified: no browser run (the cloud container has no local stack); typecheck and lint pass. A restored task's @mention links are not
re-created (the trigger re-writes the entity, the links are lost): left in 3.64.
