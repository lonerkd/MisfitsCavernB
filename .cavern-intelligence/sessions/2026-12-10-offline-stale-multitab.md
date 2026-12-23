# 2026-12-10 — offline queue: a stale replay no longer overwrites a newer change, and tabs take turns (#1034 follow-up)

The audit's two remaining queue flaws, after #1078. A change made offline and sent later could overwrite a
newer online edit to the same row, and two tabs could send the same queue at once (duplicates, and each
tab's queue rewrite losing the other's additions).

**Stale guard** (`lib/offline/write-queue.ts`, `replayWrite`, wired in `write-sync.ts`): a queued edit or
delete is sent with `updated_at=lte.<when the change was made>` added to its address, so the check and the
write are one step on the server. If it touches nothing, the row is read back: changed since → refused with
"A newer change to this was saved after this one was made offline, so the newer change was kept" (the
existing refused list + toast carry it); gone → the usual nothing-changed refusal; empty `updated_at` → sent
as made. A table with no `updated_at` column answers 400/42703 and is sent as before. A single-row upsert
is read first and refused the same way when the row is newer. A guarded send always asks for its rows back,
even when the original asked for `return=minimal` — otherwise a stopped write reads as sent. When a queued
change is sent, later queued changes to the same row have their guard moment (`guardAt`, persisted) moved
past the send, so a chain of offline edits to one row does not refuse itself, even across a stopped flush.

**One tab at a time**: sending and adding run under a Web Lock (`navigator.locks`, one per account).
Adding waits at most 3 s for the lock, then adds anyway rather than lose the change; where Web Locks are
missing, behaviour is as before. The island's waiting count now also listens for `storage`, so another
tab's sends and additions show up in this tab.

Left, filed in backlog 3.65: what a person is offered when a change is refused as stale (today: told, and
the refused entry keeps no body to re-apply — merge/prompt/re-apply is an owner call), multi-row upserts
and the two queueable RPCs (no guard), tables whose `updated_at` column exists but no trigger bumps it
(the guard is blind there), and a multi-row edit applying to the rows that are not stale while skipping
the rest without a word.

Verified locally: unit tests for stale refused / fresh sent / stale delete / gone row / no-column table /
empty `updated_at` / upsert check / `return=minimal` / same-row chain across a stopped flush, and two-tab
contention against a shared fake lock (each change sent once, an addition mid-send neither lost nor
duplicated, two additions both kept). Typecheck, lint, full test run, build, sync-intel and bible below
in the PR. Not verified: a real second tab and a real offline→online cycle on a person's device — the
lock and the guard are exercised against fakes, not a live browser against production data.
