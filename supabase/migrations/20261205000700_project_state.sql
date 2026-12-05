-- One read of a project's state (Project OS slice 1, BACKLOG 3.63).
-- The phase panel, the Brief, the Guide and the brain each asked for the same facts on their own: `project_progress`
-- (signals), `project_context` (what the suite knows for the Brief), the brief's answers, and no one had the graph's
-- counts in one place. `project_state` returns all four in one round trip, for anyone who can see the project.
--
-- SECURITY INVOKER: nothing is widened. `project_progress` already answers null for a project the caller cannot see (and
-- this answers null then too); `project_context` is its own definer function with its own access check; the brief's
-- answers and the counts are read as the caller, so row-level security decides what they count. The counts are of the
-- rows a person can see, which for anyone who can open the project is all of them.

CREATE FUNCTION public.project_state(p_project uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SECURITY INVOKER
 SET search_path TO ''
AS $function$
  with progress as (select public.project_progress(p_project) as v)
  select case when progress.v is null then null else jsonb_build_object(
    'signals', progress.v,
    'context', public.project_context(p_project),
    'answers', coalesce((select jsonb_object_agg(b.question, b.value) from public.project_brief b where b.project_id = p_project), '{}'::jsonb),
    'graph', jsonb_build_object(
      'scenes', (select count(*) from public.scenes s where s.project_id = p_project and s.removed_at is null),
      'characters', (select count(*) from public.characters c where c.project_id = p_project),
      'locations', (select count(*) from public.project_locations l where l.project_id = p_project),
      'shoot_days', (select count(*) from public.shoot_days d where d.project_id = p_project),
      'shots', (select count(*) from public.shots h where h.project_id = p_project),
      'elements', (select count(*) from public.breakdown_elements e where e.project_id = p_project))
  ) end
  from progress;
$function$;
REVOKE ALL ON FUNCTION public.project_state(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.project_state(uuid) TO authenticated;
