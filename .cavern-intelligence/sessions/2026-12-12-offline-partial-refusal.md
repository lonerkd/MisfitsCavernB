# 2026-12-12 — a partly stale offline change says so, and a stale one can be applied anyway (3.65, offline queue (1), (4))

A queued multi-row edit or delete (one aimed by a filter, not one id) carries the stale guard, so it reaches the rows not changed
since it was made and leaves the newer ones. Until now that counted as sent with no word about the rows it left.

`replayWrite` (`lib/offline/write-queue.ts`) now, after such a send goes through, reads the rows the write still matches and counts
those it did not touch that are newer than its guard moment. A count above zero comes back as `{ kind: 'sent', skipped }`;
`flushWrites` counts it sent and also records it with `partial: true`, and Settings › Offline changes shows it as "was only partly
saved", with how many items kept their newer change. A count it cannot read (rows with no id, a failed read) is not a refusal.

Tests: `write-queue.test.ts` (an edit and a delete that left newer rows, one that reached every row, the flush recording) and
`OfflineChanges.test.tsx` (the partly-saved line).

Still open in that item: (2) the stale check for upserts keyed on another column, (3) tables whose `updated_at` no trigger bumps
(its own migration PR, `20261212000800`), (5) the device clock.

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

Tests: `write-queue.test.ts` (what a stale refusal keeps, the size cap, re-queueing guarded from now, nothing to apply) and
`OfflineChanges.test.tsx` (the button shows only on a stale refusal, asks first, and queues the change).

## Also in this PR: a multi-row upsert keyed on id is checked row by row (3.65, offline queue (2))

A reorder or batch save sent as one upsert of several rows used to replay with no stale check. Now, when every row names its id
and the conflict is on `id`, the queue reads those rows' `updated_at` first, leaves out the ones changed online after the change was
made and sends the rest, recorded as partly saved with the count; all of them newer is refused as stale (so "Apply mine" offers it).
An upsert keyed on another column is sent as before.
Tests: `write-queue.test.ts` (one row of four left out, then a fully stale batch refused; another key sent as before).

The two queueable RPCs (`set_arc_positions`, `set_paper_edit`) are replayed with `p_made_at` (the guard moment) and a `PT409`
answer is recorded as stale, with Apply mine. The database half is migration `20261212000900` in its own PR; a database without it
answers `PGRST202` and the call is sent again as it was made, so the order the two land in does not matter.

Found while building it: a send moved the guard only of later writes aimed at the same single row, so two offline reorders, two
batch upserts of the same rows or two edits by the same filter made the second look stale against the first. `chainKeys` names
every key a send bumps (each row of a batch, each beat of a beat move as `character_arcs:<id>`, a paper edit's project, an edit's
table and filters) and the flush moves the guard of every later change sharing one. Tests: the keys, the PT409 and PGRST202
answers, and a beat move moving the guard of a later edit to one of its beats and not to another beat.
