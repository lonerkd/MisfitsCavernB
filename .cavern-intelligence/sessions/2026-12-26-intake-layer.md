# 2026-12-26: the intake layer (BACKLOG 3.87 + 3.88, slice 2a)

Migration `20261226130000_intake_layer.sql`, from the owner's build pack (thread-1 M2): `intake_items` gains `source`
(paste, capture, share, api, mcp, import), `meta` (an object, at most 4 KB), `state` (kept, promoted, dismissed),
`promoted_item` (the entity it became, same project, nulled if that thing is deleted) and `updated_at`. A person can now
change their own item's `meta`, `state` and `promoted_item`, and nothing else: the table-wide UPDATE grant is revoked and
those three columns granted. `anon` loses every grant on the table. A definer trigger refuses the 501st item in 24 hours
(`P0001` `intake_daily_cap`). Still private, and not tracked by the event log.

One change from the pack: the index on the new foreign key is a full index on `(promoted_item, project_id)`, not a
partial one on `promoted_item`, because `tests/integration/index-hygiene.test.ts` requires a full B-tree on every public
foreign key's columns.

Existing rows (Capture's, since #1590) read `source = 'paste'`, `state = 'kept'` from the defaults. Nothing reads them
yet; relabelling them `capture`/`promoted` rewrites production data, so it is the owner's flag O1, in its own migration.

The schema snapshot lines were produced by `supabase/fingerprint.sql` on a plain Postgres 17.12 with the table as it
stands; the types were written in the generator's format. Persona tests: `tests/integration/intake-layer.test.ts`.

**Verified:** see the PR's Verified line.
