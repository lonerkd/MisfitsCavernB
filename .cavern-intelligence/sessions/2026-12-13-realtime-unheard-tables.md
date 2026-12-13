# 2026-12-13 — Realtime: drop the tables nobody listens to

**Why:** the owner's account felt slow, and Realtime's change poller is the largest single database cost in production
(about a million calls in a month, BACKLOG 3.72). Four tables sat in the `supabase_realtime` publication with no listener in
the app: `scripts` (added 2026-10-15 as a backup path for co-writing; co-writing has since moved to Yjs over the script's
broadcast channel, `lib/scriptos/sync.ts`) and the ad tables `ad_references`, `brand_rules` and `deliverables` (added with
the copywriting format; the panels read them on load and after their own writes). Realtime decodes every write to a
published table and checks it against the subscribers; the scripts row is saved every few seconds while someone writes.

**What:** migration `20261213235000_realtime_unheard_tables.sql` drops the four (idempotent); `schema.fingerprint` loses
their four `realtime` lines; `lib/studio/realtime-publication.test.ts` keeps the publication and the listeners in step both
ways (a published table nobody hears fails it, and so does a listener on an unpublished table, the bible and casting gap of
2026-12-07). `database-and-security.md` §2.E says so.

**Apply:** production then staging, the file exactly as written, then dispatch `production-drift.yml`.

**Not verified:** the migration was not run on a local stack (a cloud container cannot pull the Supabase images); CI's
`database` job runs it and compares the fingerprint. The publication on production was read through the Supabase connector
before writing it (52 tables, these four among them).
