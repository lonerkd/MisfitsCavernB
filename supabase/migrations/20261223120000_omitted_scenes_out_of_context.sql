-- Omitted scenes stay out of what the Brief knows (BACKLOG 3.63; follows 20261207000900, which fixed project_progress and
-- project_state.graph but not this). A scene cut from a locked script keeps its row (`scenes.omitted`) and is not shot, so
-- `project_context` no longer counts it as a scene, an exterior, a location or a scene with references.
-- Otherwise exactly as in 20260928020000; CREATE OR REPLACE keeps its grants.

CREATE OR REPLACE FUNCTION public.project_context(p_project uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with sc as (
    select s.id, upper(coalesce(s.heading, '')) as heading, upper(coalesce(s.time_of_day, '')) as tod,
           nullif(upper(trim(coalesce(s.location, ''))), '') as loc, s.shoot_day,
           exists (select 1 from public.scene_media m where m.scene_id = s.id) as has_refs
      from public.scenes s
     where s.project_id = p_project and s.removed_at is null and not s.omitted
  )
  select case when not internal.can_access_project(p_project) then null else jsonb_build_object(
    'scenes', (select count(*) from sc),
    'exteriors', (select count(*) from sc where heading like 'EXT%' or heading like 'I/E%' or heading like 'INT./EXT%' or heading like 'INT/EXT%'),
    'night_exteriors', (select count(*) from sc where (heading like 'EXT%' or heading like 'I/E%' or heading like 'INT./EXT%' or heading like 'INT/EXT%') and tod like '%NIGHT%'),
    'locations', (select count(distinct loc) from sc),
    'scenes_with_refs', (select count(*) from sc where has_refs),
    'shoot_days', (select count(*) from public.call_sheets c where c.project_id = p_project),
    'characters', (select count(distinct upper(ch.name)) from public.script_characters ch join public.scripts s on s.id = ch.script_id where s.project_id = p_project),
    'cast', (select count(distinct upper(k.character_name)) from public.character_castings k where k.project_id = p_project),
    'crafts', coalesce((select jsonb_agg(distinct c.craft) from public.project_crew c
                         where c.project_id = p_project and c.craft is not null and coalesce(c.status, 'confirmed') = 'confirmed'), '[]'::jsonb),
    'crew', (select count(*) from public.project_crew c where c.project_id = p_project and coalesce(c.status, 'confirmed') = 'confirmed'),
    'viewers', (select count(*) from public.project_crew c where c.project_id = p_project and c.role = 'viewer' and coalesce(c.status, 'confirmed') = 'confirmed'),
    'breakdown', coalesce((select jsonb_object_agg(k.key, jsonb_build_object('label', k.label, 'n', k.n)) from (
                  select bc.key, bc.label, count(be.id) as n from public.breakdown_categories bc
                    left join public.breakdown_elements be on be.category_id = bc.id
                   where bc.project_id = p_project group by bc.key, bc.label) k), '{}'::jsonb),
    'channels', coalesce((select jsonb_agg(ch.name order by ch.name) from public.channels ch where ch.project_id = p_project), '[]'::jsonb),
    'budget', coalesce((select sum(b.amount) from public.budget_items b where b.project_id = p_project), 0)
  ) end;
$function$;
