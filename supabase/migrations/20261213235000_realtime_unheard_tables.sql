-- Four tables sat in the Realtime publication with nothing in the app listening to them: scripts (added 2026-10-15 as a
-- backup path for co-writing, which has since moved to Yjs over the script's broadcast channel), and the ad tables
-- ad_references, brand_rules and deliverables (added with the copywriting format, read on load only). Realtime still
-- decodes every write to a published table and checks it against the subscribers, and the scripts row is saved every
-- few seconds while someone writes, so this was work for nobody. lib/studio/realtime-publication.test.ts now keeps the
-- publication and the listeners in step. Idempotent: a project without a table in the publication is left alone.
do $$
declare
  t text;
begin
  foreach t in array array['scripts', 'ad_references', 'brand_rules', 'deliverables'] loop
    if exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime drop table public.%I', t);
    end if;
  end loop;
end $$;
