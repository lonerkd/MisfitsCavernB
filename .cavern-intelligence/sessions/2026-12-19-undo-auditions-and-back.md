# 2026-12-19: undo for auditions, and back that returns where you were

**Owner asks:** "Cont" on the undo task (3.60), and "Fix the back button, it still doesn't route properly" (the login redirect half went to the sign-in thread).

## Undo (3.60)

A sweep of `main` (5512189) for confirm texts: every "cannot be undone" left is on 3.60's on-purpose list. Two deletes added after #1122 had no undo:

- **Casting Board, cancel an audition** (`casting_auditions`): now `undoableDelete`, confirm ends "Ctrl/⌘ Z brings it back."; Undo re-reads the board.
- **Shortlist, remove a candidate**: their audition-day bookings (`casting_audition_slots`, `ON DELETE CASCADE` from the candidate) are read before the delete (`captureRows`) and booked again on Undo (`restoreRows`), after the candidate and their photos and tapes. The confirm no longer says bookings are lost. Neither table has an insert trigger that notifies anyone, so Undo sends nothing.

## Back

**Found:** the island's chevron returned to the page you were on (`planBack`, since 2026-11-22), but the **phone's pill** chevron (`MobileTabBar`) always went to the page's logical parent, and the editor's own back arrows went to fixed places (desk: Home; phone: Projects). On a phone, where the pill is the back button, back never went to where you came from. Without the Navigation API, the fallback also counted wrong: after a browser back it still claimed the page you had left, and it took one step where Studio's tab changes had pushed several.

**Changed:**
- `followBack` in `lib/island/useBackPlan.ts`: one click handler for every back control (close the top layer first; then `history.go` to the page you were on; the link's href, the parent, only when there is no such page). The island, the phone pill, the editor's desk header and its phone bar all use it, and their labels say where they go ("Back to Studio").
- The fallback record is module-level (shared by every back control on the page), forgets the previous page after a `popstate`, and steps over the page's own query-only entries (`samePageEntries`, from `history.length`).
- Tests: `lib/island/back.test.ts` (the new step count), `lib/island/useBackPlan.test.tsx` (the fallback walk and the click).

**Not verified:** a real iPhone (Safari's Navigation API path is the one a current iPhone takes; jsdom only covers the fallback). Not looked at in a browser: this container has no browser.
