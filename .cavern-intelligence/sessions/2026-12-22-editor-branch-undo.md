# Session - 2026-12-22: the branch panel's undo and its first click (BACKLOG 4.12)

- A keyboard undo after a merge now takes the merge's record (`branch_base`) back with the words, so the branch's changes are offered again; redo puts it back.
- "Branch this script" is disabled until the branch list has been read. An earlier click only showed a toast and made nothing.
