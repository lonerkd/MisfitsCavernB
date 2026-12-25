# 2026-12-25: CodeQL settled (3.84) and the offline keyed upsert's loose rows (3.65)

- **3.84:** checked against current main. The default suite the repo runs reports 5 results locally; each is fixed (`boot.ts`, `Avatar.tsx`) or a recorded decision (the two guarded server requests, the demo md5). The 21 `Superfluous trailing arguments` are not in the default suite. The item now holds only the owner's choice about `pull_request_target` for `claude-review.yml`.
- **3.65 (offline queue):** an upsert matched on other columns used to go unchecked as a whole when any row lacked a key column. Now `keyedUpsert` returns the rows that name their record (still guarded) and the `loose` ones (sent as inserts). Test in `lib/offline/write-queue-keyed.test.ts`.
- Left in 3.65: the grants policy call (owner), the `island-call` timeout (needs a week of green nightlies), a town suffix reading as a set, a clock changed while offline.
