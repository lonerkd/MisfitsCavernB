# 2026-12-12 — a partly stale offline change says so, and a stale one can be applied anyway (3.65, offline queue (1), (4))

A queued multi-row edit or delete (one aimed by a filter, not one id) carries the stale guard, so it reaches the rows not changed
since it was made and leaves the newer ones. Until now that counted as sent with no word about the rows it left.

`replayWrite` (`lib/offline/write-queue.ts`) now, after such a send goes through, reads the rows the write still matches and counts
those it did not touch that are newer than its guard moment. A count above zero comes back as `{ kind: 'sent', skipped }`;
`flushWrites` counts it sent and also records it with `partial: true`, and Settings › Offline changes shows it as "was only partly
saved", with how many items kept their newer change. A count it cannot read (rows with no id, a failed read) is not a refusal.

Tests: `write-queue.test.ts` (an edit and a delete that left newer rows, one that reached every row, the flush recording) and
`OfflineChanges.test.tsx` (the partly-saved line).

Still open in that item: (2) the stale check for multi-row upserts and the two
queueable RPCs, (3) tables whose `updated_at` no trigger bumps, (5) the device clock.

## Also in this PR: schedule versions for crew (owner said yes, 2026-12-12)

The owner said yes to crew who edit the schedule saving and restoring versions. Checking the database first showed it is already
so: `schedule.write` is an editing capability, `internal.has_capability` grants an editing one only to a confirmed lead or
contributor on a project that is not private, and that is exactly who `internal.can_shape_project` (the version write policies)
allows. The backlog's two lines saying otherwise were stale and are corrected; no migration.

## Also in this PR: "Apply mine" on a change refused as stale (owner left the call to Claude, 2026-12-12)

Decided: the newer change stays the default, and the person can put theirs back. A change refused because a newer one was kept
now keeps what it would have sent (`retry`, only when its body is 50 KB or less; any other refusal keeps nothing, since it would be
refused again). Settings › Offline changes shows **Apply mine** beside it; after a confirm that says the newer change will be lost,
`reapplyRefused` puts it back in the queue with its guard moved to that moment and asks the sender to try now
(`WRITES_RETRY_EVENT`, heard by `write-sync.ts`). If the item changes yet again before it lands, it is refused again with the same
choice. A field-level merge was not built: the queue does not know which fields the newer change touched.

Also decided, not built here: a companion format's approval gate counts only that pack's own approved work, given after the
project reached the phase before the gate (BACKLOG, the companion approval item). It needs a migration, so it rides alone.

Tests: `write-queue.test.ts` (what a stale refusal keeps, the size cap, re-queueing guarded from now, nothing to apply) and
`OfflineChanges.test.tsx` (the button shows only on a stale refusal, asks first, and queues the change).
