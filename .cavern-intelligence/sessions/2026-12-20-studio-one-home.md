# 2026-12-20: Home's lead no longer lists a backlog (3.75 item 4, 3.83)

**Why:** on Home the Next press card named three earlier steps and "+14 more" under the lead, crowding the one thing to do next (3.83: "earlier phases fold into one line"). The rest of item 4 (merging Home with the One Path panel) is a layout decision the backlog says to settle with that panel first; the milestone shown in the card and highlighted in the phase list below it is the same record on purpose (the card is the headline, the list its context), so it stays.

**What changed:** `NextPress` names up to three earlier steps; more than that folds into one line, "Still open behind you: N steps from earlier phases, first X". Test: `NextPress.test.tsx` (a Production project with nothing done folds, and no "+N more" remains).

Verified: typecheck, unit tests (components/progress); local-stack production build, then Home with a Production project on desktop 1440 and phone 390 shows the folded line.
