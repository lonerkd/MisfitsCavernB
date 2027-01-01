# 2027-01-01 — Money's windows: editing at the foot, and Locations' warnings looked at

Follow-up to the long-lists sweep (#1981). Two gaps were named there: a line changed inside Money's budget-lines window was never exercised, and Locations' windowed warnings were not looked at.

- `e2e/long-lists-money.spec.ts` gains a phone-width test (390 px, 40 lines): scroll the window to its foot, switch Line 40 above the line (row written), post it to Jobs, delete it (confirm), then add Line 41 with the amount field fully inside the viewport. It passes.
- `e2e/long-lists-locations.spec.ts` (new): eight places with no cost give eight "No cost yet" warnings in the "All warnings" window at 390 px; the window scrolls and the last note is reachable. Looked at by eye: the heading and count sit above the window, notes keep their jump and dismiss buttons, and the bottom fade shows.
- No app code changed; nothing was wrong.
- Main's `checks` was red at f176b39 (a type clash between #1972 and the editor split) and fixed by #1980; the build for this look was made on 98eb6fd.
