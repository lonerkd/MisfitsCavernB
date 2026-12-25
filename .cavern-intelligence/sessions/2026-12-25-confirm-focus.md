# 2026-12-25: the confirm box traps focus, answers no on Escape, and gives focus back (BACKLOG 3.64)

The follow-up named in `2026-12-24-confirm-alertdialog.md`. While `useConfirm()`'s box is up: Tab and Shift+Tab stay on its two buttons, Escape answers no, and focus returns to what had it before the question (taken before the box mounts, because its own Confirm button takes focus on mount). Existing flows are unchanged: the buttons, backdrop click and styling are as before.

`Modal`'s own Escape handler would otherwise also close a Modal that a confirm was opened over (the confirm lives outside the Modal's element), so it now stands aside while any alert dialog is up. Tests: two new cases in `Confirm.test.tsx` fail without the change, one in `primitives.test.tsx` for the Modal guard.

**Verified:** see the PR's Verified line.
