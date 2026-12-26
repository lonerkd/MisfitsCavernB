-- Two tables join the Realtime publication, each with a listener that ships in the same change (BACKLOG 3.79 c, 3.57).
--
--   deliverables         the project's facts (lib/os/liveFacts.ts) count a script's deliverables; a deliverable added or removed by
--                        crew or a background job now announces like the other fact tables. It is small and rarely written.
--   project_guide_ticks  a step ticked by hand is the project's, shared by everyone; a tick now reaches the other open windows
--                        at once. The listener takes INSERT only: Realtime does not filter DELETE events by row security, so an
--                        untick still arrives with the page coming back into view, as before.
--
-- Row security still decides who receives each change (deliverables and project_guide_ticks by `internal.can_access_project`).
-- `scripts` stays out on purpose: it is the heaviest write in the database (saved every few seconds while someone writes) and
-- the Realtime usage is already over the plan, so the script half of the facts keeps reading on focus.
-- Idempotent: a table already in the publication is left alone.
do $$
declare
  t text;
begin
  foreach t in array array['deliverables', 'project_guide_ticks'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
