# 2026-12-26: the API meter's bytes-only takes are bounded (BACKLOG 3.88, slice 2b review)

#1678 (the API meter) was rated high risk and merged before its review, against RULES 11. The review, done after the
merge, found one real problem: a take with no calls and no writes is never refused (it records bytes after an answer has
gone), so a signed-in person could add one counter row per call by naming a new project each time, without limit until
the two-day purge. `20261226150000_api_meter_bytes_bound.sql` replaces `api_take`: a zero take records nothing, and a
bytes-only take joins the caller's row for that project from this minute or the last, or else their no-project row. The
rest of the review found nothing to change: every reference is schema-qualified under an empty `search_path`, the caller
is always taken from the session, the advisory lock serialises one caller's takes, and the person's limits are summed
across projects, so naming many projects spends the same allowance.

Lesson for this lane: a PR the risk bot rates high gets its review before the merge, even when "merge on green" is the
standing instruction; green CI is not the review.

**Verified:** see the PR's Verified line.
