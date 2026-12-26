-- The development counts join project_state (BACKLOG 3.63 slice 1).
-- `readSignals` made seven more requests after the one state read: mood boards, the world's entries, pitch boards (two reads), open
-- job posts, casting candidates and campaigns. They are the same counts, so they now come in the one answer, under `development`.
-- Additive: `project_state` is exactly as 20261207000900 defined it with one more key; SECURITY INVOKER as before, so row-level
-- security still decides what each person counts, and the same grants stay. A server without this function body keeps working: the
-- client falls back to the separate reads when the key is missing.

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
      'scenes', (select count(*) from public.scenes s where s.project_id = p_project and s.removed_at is null and not s.omitted),
      'characters', (select count(*) from public.characters c where c.project_id = p_project),
      'locations', (select count(*) from public.project_locations l where l.project_id = p_project),
      'shoot_days', (select count(*) from public.shoot_days d where d.project_id = p_project),
      'shots', (select count(*) from public.shots h where h.project_id = p_project),
      'elements', (select count(*) from public.breakdown_elements e where e.project_id = p_project),
      'items', (select count(*) from public.project_items i where i.project_id = p_project)),
    'rules', coalesce((select jsonb_agg(jsonb_build_object('key', r.key, 'patch', r.patch, 'off', r.off) order by r.key) from public.path_rules r), '[]'::jsonb),
    'development', jsonb_build_object(
      'boards', (select count(*) from public.mood_boards mb where mb.project_id = p_project),
      'world_entries', coalesce((select
          case when jsonb_typeof(w.locations) = 'array' then jsonb_array_length(w.locations) else 0 end
        + case when jsonb_typeof(w.lore) = 'array' then jsonb_array_length(w.lore) else 0 end
        + case when jsonb_typeof(w.rules) = 'array' then jsonb_array_length(w.rules) else 0 end
        + case when jsonb_typeof(w.timeline) = 'array' then jsonb_array_length(w.timeline) else 0 end
        from public.worlds w where w.project_id = p_project limit 1), 0),
      'pitch_boards', (select count(distinct pb.portfolio_project_id) from public.portfolio_blocks pb
                        where pb.portfolio_project_id in (select pp.id from public.portfolio_projects pp where pp.source_project_id = p_project)),
      'job_posts_open', (select count(*) from public.jobs j where j.project_id = p_project and j.status = 'open'),
      'casting_candidates', (select count(*) from public.casting_candidates cc where cc.project_id = p_project),
      'campaigns_live', (select count(*) from public.campaigns ca where ca.project_id = p_project and ca.status = 'live'),
      'campaigns_dated', (select count(*) from public.campaigns ca where ca.project_id = p_project and ca.start_date is not null))
  ) end
  from progress;
$function$;
