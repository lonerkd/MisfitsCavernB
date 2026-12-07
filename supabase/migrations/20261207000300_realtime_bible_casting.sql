-- The script reader follows the character bible and the casting shortlist (useSuitePriors reads script_characters and
-- casting_candidates), but neither table was in the Realtime publication, so a collaborator's new character or a candidate
-- added for a role never reached an open script until the next focus. RLS still decides who receives each change
-- (script_characters by can_access_script, casting_candidates by can_access_project). Idempotent: a project that already
-- has a table in the publication is left alone.
do $$
declare
  t text;
begin
  foreach t in array array['script_characters', 'casting_candidates'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
