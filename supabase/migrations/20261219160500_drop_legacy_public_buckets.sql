-- Drop the three legacy public storage buckets: assets, studio-assets, sfx-library.
--
-- The baseline created them (20260926000000) before the app moved to
-- project-media (private) and sfx_library (public read, per-user folders). Their
-- upload policies were dropped long ago, so they take no uploads, and nothing in
-- the app reads them. On production all three were empty on 2026-12-19. A public
-- bucket nobody uses is still a public address a scanner can probe, so they go.
--
-- Only an empty bucket is removed: if one ever holds an object, it stays and the
-- drift check flags it, rather than this migration deleting someone's file.
-- Storage refuses a plain DELETE on storage.buckets (protect_buckets_delete)
-- unless the transaction sets storage.allow_delete_query; the setting is local
-- to this transaction.

select set_config('storage.allow_delete_query', 'true', true);

delete from storage.buckets b
where b.id in ('assets', 'studio-assets', 'sfx-library')
  and not exists (select 1 from storage.objects o where o.bucket_id = b.id);
