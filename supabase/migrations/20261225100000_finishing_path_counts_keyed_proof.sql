-- The finishing path counts what is keyed, and a step follows a step only while that step's proof still holds (BACKLOG 3.52).
-- (a) A project that typed its own pipeline and deliverables by hand and then set the path up held both sets, and
-- `project_progress` counted every `post_items` row, so the pipeline and deliverables milestones waited on the hand-typed
-- lookalikes too. Once any keyed step exists, only keyed steps count in 'stages', 'stages_done', 'deliverables' and
-- 'deliverables_done'; a project with no keyed step counts as before.
-- (b) `post_step_blockers`' `after:<key>` code said "a step it follows is not done"; a step that was done but lost its proof
-- (its file deleted, its cut unlocked) still unblocked what follows it. A followed step now blocks until it is done AND has no
-- blockers of its own (the rules are acyclic: each `after` list names earlier steps only).
-- Both functions are otherwise exactly as they were (20261127000700 and 20261212000200): same security, same grants.
-- Apply from this file exactly as written.


CREATE OR REPLACE FUNCTION public.project_progress(p_project uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SECURITY INVOKER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'status', p.status,
    'project_type', p.project_type,
    'format', (select jsonb_build_object(
                 'phase_labels', f.phase_labels,
                 'skip_phases', to_jsonb(f.skip_phases),
                 'skip_milestones', to_jsonb(f.skip_milestones),
                 'phased', f.phased)
               from public.project_formats f where f.name = p.project_type),
    'visibility', p.visibility,
    'unlock_all', coalesce(p.settings->'unlockAllTools' = 'true'::jsonb, false),
    'logline', char_length(btrim(coalesce(p.description, ''))) >= 10,
    'scripts', (select count(*) from public.scripts s
                 where s.project_id = p.id and char_length(btrim(coalesce(s.content, ''))) > 0),
    'characters', (select count(*) from public.script_characters c
                    join public.scripts s on s.id = c.script_id where s.project_id = p.id),
    'scenes', (select count(*) from public.scenes sc where sc.project_id = p.id and sc.removed_at is null and not sc.omitted),
    'scenes_wrapped', (select count(*) from public.scenes sc
                        where sc.project_id = p.id and sc.removed_at is null and not sc.omitted and sc.status = 'wrapped'),
    'scenes_read', (select count(*) from public.scenes sc
                     where sc.project_id = p.id and sc.removed_at is null and not sc.omitted and sc.read_at is not null),
    'documents', (select count(*) from public.project_documents d where d.project_id = p.id),
    'documents_done', (select count(*) from public.project_documents d where d.project_id = p.id and d.status = 'done'),
    'documents_open', (select count(*) from public.project_documents d where d.project_id = p.id and d.status in ('needed', 'pending')),
    'beats', (select count(*) from public.project_beats b where b.project_id = p.id),
    'media', (select count(*) from public.media m where m.project_id = p.id),
    'media_shared', (select count(*) from public.media m where m.project_id = p.id and m.shared),
    'crew', (select count(*) from public.project_crew pc where pc.project_id = p.id),
    'crew_confirmed', (select count(*) from public.project_crew pc where pc.project_id = p.id and coalesce(pc.status, 'confirmed') = 'confirmed'),
    'castings', (select count(*) from public.character_castings cc where cc.project_id = p.id),
    'cast_roles', (select count(distinct sc2.character_id) from public.scene_characters sc2 join public.scenes sn on sn.id = sc2.scene_id and sn.removed_at is null and not sn.omitted where sc2.project_id = p.id),
    'cast_roles_cast', (select count(distinct sc2.character_id) from public.scene_characters sc2 join public.scenes sn on sn.id = sc2.scene_id and sn.removed_at is null and not sn.omitted
                         where sc2.project_id = p.id
                           and exists (select 1 from public.character_castings cc2 where cc2.project_id = p.id and cc2.character_id = sc2.character_id)),
    'shots', (select count(*) from public.shots sh where sh.project_id = p.id),
    'call_sheets', (select count(*) from public.call_sheets cs where cs.project_id = p.id and cs.shoot_date is not null),
    'call_sheets_issued', (select count(*) from public.call_sheets cs where cs.project_id = p.id and cs.issued_at is not null),
    'shoot_start', (select min(cs.shoot_date)::text from public.call_sheets cs where cs.project_id = p.id),
    'shoot_end', (select max(cs.shoot_date)::text from public.call_sheets cs where cs.project_id = p.id),
    'locations', (select count(*) from public.project_locations l where l.project_id = p.id),
    'locations_confirmed', (select count(*) from public.project_locations l where l.project_id = p.id and l.status = 'confirmed'),
    'budget_approved', (p.budget_approved_at is not null),
    'cuts_locked', (select count(*) from public.post_cuts pc2 where pc2.project_id = p.id and pc2.locked_at is not null),
    'permits_open', (select count(*) from public.project_locations l where l.project_id = p.id and l.permit in ('needed', 'applied')),
    'breakdown_elements', (select count(*) from public.breakdown_elements be where be.project_id = p.id),
    'revisions', (select count(*) from public.script_revisions r
                   join public.scripts s on s.id = r.script_id where s.project_id = p.id),
    'tasks', (select count(*) from public.project_tasks t where t.project_id = p.id),
    'tasks_done', (select count(*) from public.project_tasks t where t.project_id = p.id and t.completed),
    'budget_lines', (select count(*) from public.budget_items bi where bi.project_id = p.id),
    'milestones', (select count(*) from public.timeline_items ti where ti.project_id = p.id),
    'cuts', (select count(*) from public.post_cuts pc where pc.project_id = p.id),
    'post_notes', (select count(*) from public.post_notes pn where pn.project_id = p.id),
    'post_notes_open', (select count(*) from public.post_notes pn where pn.project_id = p.id and pn.resolved_at is null),
    'stages', (select count(*) from public.post_items pi where pi.project_id = p.id and pi.kind = 'stage'
                      and (pi.step_key is not null or not exists (select 1 from public.post_items k where k.project_id = p.id and k.step_key is not null))),
    'stages_done', (select count(*) from public.post_items pi where pi.project_id = p.id and pi.kind = 'stage' and pi.status = 'done'
                      and (pi.step_key is not null or not exists (select 1 from public.post_items k where k.project_id = p.id and k.step_key is not null))
                      and (pi.step_key is null or cardinality(public.post_step_blockers(p.id, pi.step_key, pi.kind, pi.asset_media_id is not null or pi.asset_url is not null)) = 0)),
    'deliverables', (select count(*) from public.post_items pi where pi.project_id = p.id and pi.kind = 'deliverable'
                      and (pi.step_key is not null or not exists (select 1 from public.post_items k where k.project_id = p.id and k.step_key is not null))),
    'deliverables_done', (select count(*) from public.post_items pi where pi.project_id = p.id and pi.kind = 'deliverable' and pi.status = 'done'
                      and (pi.step_key is not null or not exists (select 1 from public.post_items k where k.project_id = p.id and k.step_key is not null))
                      and (pi.step_key is null or cardinality(public.post_step_blockers(p.id, pi.step_key, pi.kind, pi.asset_media_id is not null or pi.asset_url is not null)) = 0)),
    'finish', (select coalesce(jsonb_agg(jsonb_build_object(
                  'id', pi.id, 'key', pi.step_key, 'kind', pi.kind, 'status', pi.status, 'assigned_to', pi.assigned_to,
                  'blockers', to_jsonb(public.post_step_blockers(p.id, pi.step_key, pi.kind, pi.asset_media_id is not null or pi.asset_url is not null)))
                  order by pi.kind desc, pi.position, pi.created_at), '[]'::jsonb)
               from public.post_items pi where pi.project_id = p.id and pi.step_key is not null),
    'campaigns', (select count(*) from public.campaigns ca where ca.project_id = p.id),
    'festivals_submitted', (select count(*) from jsonb_array_elements(
                              case when jsonb_typeof(p.festival_submissions) = 'array' then p.festival_submissions else '[]'::jsonb end) f
                            where f->>'status' in ('submitted', 'accepted')),
    'portfolio', (select count(*) from public.portfolio_projects pp where pp.source_project_id = p.id)
  )
  from public.projects p
  where p.id = p_project;
$function$;

CREATE OR REPLACE FUNCTION public.post_step_blockers(p_project uuid, p_key text, p_kind text, p_has_asset boolean)
 RETURNS text[]
 LANGUAGE sql
 STABLE
 SECURITY INVOKER
 SET search_path TO ''
AS $function$
  with rule as (
    select coalesce((select r.after from (values
      ('picture-lock', '{}'::text[]),
      ('vfx', '{picture-lock}'::text[]),
      ('sound-mix', '{picture-lock}'::text[]),
      ('music', '{picture-lock}'::text[]),
      ('colour-grade', '{picture-lock,vfx}'::text[]),
      ('titles', '{picture-lock}'::text[]),
      ('master', '{sound-mix,music,colour-grade,titles,vfx}'::text[]),
      ('picture-master', '{master}'::text[]),
      ('audio-stems', '{sound-mix}'::text[]),
      ('subtitles', '{picture-lock}'::text[]),
      ('captions', '{picture-lock}'::text[]),
      ('cue-sheet', '{music}'::text[]),
      ('trailer', '{picture-lock}'::text[]),
      ('key-art', '{}'::text[]),
      ('stills', '{}'::text[]),
      ('press-kit', '{}'::text[]),
      ('screener', '{master}'::text[]),
      ('social-cut', '{master}'::text[]),
      ('cutdowns', '{master}'::text[]),
      ('thumbnail', '{}'::text[]),
      ('episode-file', '{master}'::text[]),
      ('transcript', '{picture-lock}'::text[]),
      ('show-notes', '{}'::text[]),
      ('cover-art', '{}'::text[])
    ) r(key, after) where r.key = p_key), '{}'::text[]) as after,
    case p_key when 'picture-lock' then 'edit' when 'sound-mix' then 'sound' when 'music' then 'music'
               when 'colour-grade' then 'color' when 'titles' then 'titles' when 'vfx' then 'vfx' end as dept
  )
  select coalesce(array_agg(x.code order by x.ord, x.sub), '{}'::text[])
  from (
    select 1 as ord, a.n as sub, 'after:' || a.k as code
      from rule, unnest(rule.after) with ordinality as a(k, n),
           lateral (select pi.status, pi.step_key, pi.kind, (pi.asset_media_id is not null or pi.asset_url is not null) as has_asset
                      from public.post_items pi where pi.project_id = p_project and pi.step_key = a.k offset 0) f
     -- `offset 0` keeps the step's own row out of the planner's reach: the recursive call below must run only for the step this
     -- one follows, never for every row of the project (that would recurse on the step itself).
     where f.status <> 'done'
        or cardinality(public.post_step_blockers(p_project, f.step_key, f.kind, f.has_asset)) > 0
    union all
    select 2, 0, 'cut-locked'
     where p_key in ('picture-lock', 'sound-mix', 'colour-grade', 'titles', 'master')
       and not exists (select 1 from public.post_cuts c where c.project_id = p_project and c.locked_at is not null)
    union all
    select 3, 0, 'notes:' || rule.dept || ':' || o.n
      from rule, lateral (select count(*) as n from public.post_notes pn
                           where pn.project_id = p_project and pn.department = rule.dept and pn.resolved_at is null) o
     where rule.dept is not null and o.n > 0
    union all
    select 4, 0, 'spots:' || o.n
      from (select count(*) as n from public.production_records pr
             where pr.project_id = p_project and pr.kind = 'spotting' and coalesce(pr.data->>'status', '') <> 'approved') o
     where p_key = 'sound-mix' and o.n > 0
    union all
    select 5, 0, 'cues:' || o.n
      from (select count(*) as n from public.production_records pr
             where pr.project_id = p_project and pr.kind = 'cues' and coalesce(pr.data->>'status', '') not in ('cleared', 'original')) o
     where p_key in ('music', 'cue-sheet') and o.n > 0
    union all
    select 6, 0, case when o.total = 0 then 'vfx-none' else 'vfx:' || o.open end
      from (select count(*) as total, count(*) filter (where coalesce(pr.data->>'status', '') <> 'approved') as open
              from public.production_records pr where pr.project_id = p_project and pr.kind = 'vfxShots') o
     where p_key = 'vfx' and (o.total = 0 or o.open > 0)
    union all
    select 7, 0, 'asset'
     where not coalesce(p_has_asset, false) and (p_kind = 'deliverable' or p_key in ('sound-mix', 'colour-grade', 'master'))
  ) x;
$function$;
