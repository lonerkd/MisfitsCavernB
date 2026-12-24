# 2026-12-24: the fingerprint also reads PUBLIC grants and storage.objects (BACKLOG 3.65)

- The first grant lines (#1505) covered `anon` and `authenticated` in `public`. A grant to `PUBLIC`, and any on `storage.objects`, still changed no line; both now do. No grant changed, no migration.
- The snapshot gains two lines (`storage.objects` for `anon` and `authenticated`). Read-only on production before merge: the 288 grant lines match the local build (count and md5).
- `tests/integration/drift-grants.test.ts` changes grants in a rolled-back transaction; four of its six cases fail on the previous query.

**Verified:** see the PR's Verified line.
