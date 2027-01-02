# 2027-01-02 — Boards in a Notes project (3.54), and the view-as specs

**What shipped.** No code change was needed for free-form boards in a Notes project: `librarySections` already lists Boards
for a format with no phases. What was missing was proof, so `e2e/notes-boards.spec.ts` makes a Notes project, creates a board in
its Library, adds a note card, reloads and reads the card back from `mood_board_items`. 3.54's "left" line drops the item.

**Also run (no change needed).** `e2e/view-as.spec.ts` and `e2e/view-as-role.spec.ts` pass on a production build against the local
stack. The View as control (batch D, `SegmentedControl`) at 390 and 1440 px fits its row with no inner scroll.

**Verified:** built the app against the local stack; the new spec and both view-as specs pass (3 of 3); looked at the project
page's View as control at 390 and 1440 px. No migration.
