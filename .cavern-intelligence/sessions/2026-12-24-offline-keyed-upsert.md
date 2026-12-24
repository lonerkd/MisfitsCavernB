# 2026-12-24: offline, upserts matched on other columns (BACKLOG 3.65)

- **Reproduced** (`lib/offline/write-queue-keyed.test.ts`): a queued upsert keyed on `project_id,kind,item_id` (production records) replaced a newer online change; and an offline edit then delete of one record refused the delete, since sending the edit bumps `updated_at`.
- **Fixed** in `lib/offline/write-queue.ts`: the replay reads the rows by their conflict columns and leaves out the newer ones; the upsert and an `eq`/`in` edit or delete of the same record share a chain key.
- A probe the server refuses (no `updated_at`, address too long) sends the write as before rather than dropping it.

**Verified:** see the PR's Verified line. No screen changed; not run against a live server offline.
