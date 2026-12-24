# 2026-12-24: the five waiting migrations are on production and staging

`20261221120000` to `20261224120000`, applied at the owner's word. Two sessions did it at the same minute: each saw "not applied", one's `CREATE FUNCTION` then failed on staging as already existing, and both histories hold extra rows (the same files under two versions). Nothing was removed from `schema_migrations`; that is the owner's call. **Next time:** read the history and the other sessions just before applying.

**Verified:** md5 of all 13 function bodies on staging equals the files'; on staging the wider `reports_kind_check`, the revoke trigger and `intake_items` with three policies are present, and production showed the same before the second session's re-run; drift run 51543362390 green. Not verified: the new report kinds and intake through the app on production. Docs only; no screen.
