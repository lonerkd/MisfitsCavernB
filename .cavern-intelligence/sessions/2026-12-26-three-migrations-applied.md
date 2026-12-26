# 2026-12-26: three migrations applied

#1742 (`project_state` gains `development`), #1745 (table read rate and bookmarks) and #1746 (the picture master must be a video) were applied one at a time, staging first, then production, each file's function hashes checked against `schema.fingerprint`. Each was reviewed (RULES 11) and `claude-review` posted on its exact head. None drops or deletes anything. The drift check on `main` is green after each (runs 51951470374 and 51952088760 for the last two).

Notes: a drift run on a branch that is behind `main` shows the other merged migrations as differences; it is not a defect of the branch. `mobile-audit` was red on #1745 only on the theme-scan click timeouts that #1738 fixes.
