# 2026-12-24: a script the server never accepted now uploads and is listed (BACKLOG 3.56)

A script made offline, or whose first upload failed, never reached the server while it stayed open: the offline queue skips open scripts and the live editor only updates an existing row. It was also missing from the online script list. Such a script now carries `unsent` on the device: the queue creates it even while open, and the list shows it (this person's only, same project). A script deleted elsewhere never carries the mark, so it is not brought back.

Not covered: copies already stuck on a device before this change have no mark; they upload once another script is open when the queue runs.

Queued next, not started: 3.53, choosing a push's send time inside the day's window from the hour the person reads.

**Verified:** see the PR's Verified line.
