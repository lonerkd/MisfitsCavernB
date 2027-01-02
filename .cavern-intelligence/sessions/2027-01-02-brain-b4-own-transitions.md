# 2027-01-02 — B4: a script's own transition words (3.21)

**What shipped.** The document profile learns a script's own transitions. A short (up to four words) shouted line, alone
between blank lines, with a scene heading next, that says the same words three or more times (`ownTransitionMinCount`) is read as
a transition (`preScanOwnTransitions`, `lib/scriptos/parser.ts`). A speaker never stands directly before a heading, so this cannot
take a cue. Before, `LAP DISSOLVE` read as action. Words the reader already knows as a heading, a time of day or a camera
angle are skipped; a line said twice, or not before a heading, reads as before. No migration, no new export.

**Verified:** `npx vitest run lib/scriptos` (1057 pass, corpus ratchets unchanged), two new tests in `profile-b4.test.ts`, the
parser reference regenerated, typecheck and eslint. Follow-up: none for B4; plain speech from a talking prop waits on a real script.
