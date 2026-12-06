-- Project OS slice 5 (BACKLOG 3.63): kinds as data, and the item count in the one state read.
--
-- 1. `project_formats.kinds` holds the open entity kinds a format's projects keep (a podcast's episodes and guests, a
--    game's levels): the same shape as a project's own `settings.kinds`, edited by an admin in Admin > Formats, so a new
--    pack needs no deploy. Empty means the format has no kinds of its own (a built-in pack of its name still applies in the
--    app). Reading and writing follow the table's existing policies (everyone reads, an admin writes); nothing else changes.
-- 2. `project_state` (20261205000800) gains `graph.items`: the project's open-kind items, so a rule can read how many a
--    project has (a podcast with no episode yet). The rest of the function is exactly as it was.

ALTER TABLE public.project_formats
  ADD COLUMN kinds jsonb NOT NULL DEFAULT '[]'::jsonb
  CONSTRAINT project_formats_kinds_check CHECK (jsonb_typeof(kinds) = 'array' AND pg_column_size(kinds) <= 12000);

CREATE OR REPLACE FUNCTION public.project_state(p_project uuid)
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
      'elements', (select count(*) from public.breakdown_elements e where e.project_id = p_project),
      'items', (select count(*) from public.project_items i where i.project_id = p_project)),
    'rules', coalesce((select jsonb_agg(jsonb_build_object('key', r.key, 'patch', r.patch, 'off', r.off) order by r.key) from public.path_rules r), '[]'::jsonb)
  ) end
  from progress;
$function$;
