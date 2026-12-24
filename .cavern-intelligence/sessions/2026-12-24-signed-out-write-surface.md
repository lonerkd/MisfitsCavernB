# 2026-12-24: the signed-out write surface is pinned (BACKLOG 3.65, grant review)

`anon` holds the platform's default write grants on most tables, so RLS is the only wall. Read from the schema snapshot: 8 write policies apply to signed-out callers, all gated on membership helpers that compare `auth.uid()`, and no writable table lacks RLS. `lib/ci/write-surface.test.ts` keeps it so. No migration, no grant changed.

It judges the snapshot, not production; the drift check is what ties the two together.

**Verified:** see the PR's Verified line.
