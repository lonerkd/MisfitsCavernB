# 2026-12-26: the project event log applied (no code change)

`20261226120000_project_events` (#1655) applied from its file exactly (sha256 `67d270eb…`) on the owner's word: staging first,
then production after the merge. On both, the 16 function body hashes equal `schema.fingerprint`, 56 triggers, the
retention cron at `17 4 * * *`. `production-drift.yml` run 51875277903 green on `26d1486`.

Staging timings (throwaway project under the seeded demo account, deleted after): a 2,000-row breakdown insert 737 ms;
100 saves of a 205 KB script 4,676 ms in all, the log's own hashing and diff 362 ms of it; a 5,001-row project delete
596 ms, nothing left in the log. Access on staging: the owner read 3 of 3 events, an outsider 0; an outsider insert and an
anon select were refused; a postgres update was refused as append-only. Advisor: one new line, `project_event_access`
callable by signed-in users, intended and on the allowlist.

**Verified:** the reads above against staging and production, and the drift run.
