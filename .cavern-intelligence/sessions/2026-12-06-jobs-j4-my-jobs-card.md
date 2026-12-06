# 2026-12-06 — Jobs J4: the My Jobs card takes the board card's anatomy

`MyJobCard` (components/jobs/JobCards.tsx): the title leads, then one quiet meta line (role · status · applicants) instead of two filled pills and a loose applicant count; the Close action stays at the end. The applied state on the board's card already reads as a status (`Applied · …`, role="status"), so J4's second half was already true.

Verified: `tsc`, and vitest for `components/jobs` and `app/(suite)/jobs` (17 tests). Not looked at in a browser (a cloud container has no local stack), so the spacing is unchecked by eye. Left: J3 (the board's chrome on the shared kit), a bigger piece.

**Also (the nightly, #731):** the last two red specs, the Costumes tests in `records-links`, were not a render loop: since #992 crew save only in their own department's tools, so the camera operator the spec signed in as is read-only in Costumes and the form is taken away once the permission loads (the select "detached"). The spec now signs in as a costume designer for those two tests. The earlier note about a Costumes render loop was wrong; the per-test project phase change from #1039 is harmless but not needed.
