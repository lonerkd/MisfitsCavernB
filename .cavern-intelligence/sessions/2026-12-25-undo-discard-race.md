# 2026-12-25: a discard cannot lose to an upload; meal plans write one at a time (BACKLOG 3.60)

#1553 merged at its first commit before the second round of review fixes reached it; this carries them.

- A capture already uploading says so; a queued one that was discarded is never sent; unreadable phone storage is an error, not "already sent".
- Two quick meal-plan changes no longer race; two devices still can (BACKLOG 3.64).
- Review: three minor points left (a no-op meal removal does not refresh; "being sent" can precede a failed send; the duplicate craft is matched by message text).

**How to apply:** check the pull request is still open before pushing a follow-up to it.

**Verified:** see the PR's Verified line.
