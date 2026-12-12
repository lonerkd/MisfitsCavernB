# 2026-12-12 — a partly stale offline change says so (3.65, offline queue (4))

A queued multi-row edit or delete (one aimed by a filter, not one id) carries the stale guard, so it reaches the rows not changed
since it was made and leaves the newer ones. Until now that counted as sent with no word about the rows it left.

`replayWrite` (`lib/offline/write-queue.ts`) now, after such a send goes through, reads the rows the write still matches and counts
those it did not touch that are newer than its guard moment. A count above zero comes back as `{ kind: 'sent', skipped }`;
`flushWrites` counts it sent and also records it with `partial: true`, and Settings › Offline changes shows it as "was only partly
saved", with how many items kept their newer change. A count it cannot read (rows with no id, a failed read) is not a refusal.

Tests: `write-queue.test.ts` (an edit and a delete that left newer rows, one that reached every row, the flush recording) and
`OfflineChanges.test.tsx` (the partly-saved line).

Still open in that item: (1) the owner's call on re-applying a refused change, (2) the stale check for multi-row upserts and the two
queueable RPCs, (3) tables whose `updated_at` no trigger bumps, (5) the device clock.

## Also in this PR: schedule versions for crew (owner said yes, 2026-12-12)

The owner said yes to crew who edit the schedule saving and restoring versions. Checking the database first showed it is already
so: `schedule.write` is an editing capability, `internal.has_capability` grants an editing one only to a confirmed lead or
contributor on a project that is not private, and that is exactly who `internal.can_shape_project` (the version write policies)
allows. The backlog's two lines saying otherwise were stale and are corrected; no migration.
