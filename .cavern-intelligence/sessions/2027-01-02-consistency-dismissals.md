# 2027-01-02: dismissals for the cross-tool consistency findings (BACKLOG 3.58, Consistency)

- **Built, no migration:** each finding in Characters › "Across the project" has "It is on purpose"; a dismissed one moves to a "Dismissed · n" fold with "Show again". Dismissals are the person's own, on every device, stored through the same `brain_decisions` store the World notes use (`useDismissedWorldNotes`); a finding's id starts with its rule, so it cannot meet a world note's id, and it is stable across edits.
- **Tests:** `CharacterDialogue.test.tsx` (dismiss moves a finding to the fold; show again). The hook's own persistence is covered by `useDismissedWorldNotes.test.tsx`. No browser look: the local stack on this machine would not open the Studio (see the previous note).
- **Left (3.58 Consistency):** the owner's call on Characters versus the Story tab for the checks.
