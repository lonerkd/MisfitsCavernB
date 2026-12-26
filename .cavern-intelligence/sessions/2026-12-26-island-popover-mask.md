# 2026-12-26: the island's popovers were masked away (e2e-red #1767)

The scheduled e2e failed in `e2e/mobile.spec.ts` at the project list: the option never became tappable. Reproduced alone on `main`. Cause: #1718 put `mc-edge-fade` (a CSS mask) on the island's app row, and the project list, the sound panel and the notifications panel open from inside that row; a mask clips every descendant to the row's box, so on a phone, where the row scrolls and the fade is on, the open list was painted away.

Fix: while a `.island-popover` is open inside the row, its fade is off (`:has`). `e2e/island-compact-dock.spec.ts` now opens the project list with the fade on and checks that the list is what a tap would hit. `mobile.spec.ts` and the compact dock spec pass locally (10 of 10).

The other failure in run 51935752638 (part 2) is dealt with in the issue: the runner could not pull images that night (the registry's data limit); a full run on this branch will say whether part 2 is clean.
