# 2026-12-06 — Jobs J4: the My Jobs card takes the board card's anatomy

`MyJobCard` (components/jobs/JobCards.tsx): the title leads, then one quiet meta line (role · status · applicants) instead of two filled pills and a loose applicant count; the Close action stays at the end. The applied state on the board's card already reads as a status (`Applied · …`, role="status"), so J4's second half was already true.

Verified: `tsc`, and vitest for `components/jobs` and `app/(suite)/jobs` (17 tests). Not looked at in a browser (a cloud container has no local stack), so the spacing is unchecked by eye. Left: J3 (the board's chrome on the shared kit), a bigger piece.
