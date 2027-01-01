-- Crew confirmed per role (BACKLOG 3.52; owner 2027-01-01: "Director, Producer and the first AD for a film, nobody for formats
-- with no shoot, set as data on Admin > Formats so you can change it", and a hint, never a blocker).
-- project_formats.required_roles is that list; project_progress gains crew_roles_required, crew_roles_filled (a role is filled
-- by one confirmed project_crew row whose craft matches it (role there is the access level, not the job), case and outer spaces ignored) and crew_roles_missing
-- (the names still open, for the hint). Film (Feature, Short Film) starts with Director, Producer, First assistant director; every other
-- format starts with none, so no other project's path changes. The function is otherwise exactly as in 20261225100000:
-- same security, grants and keys (the three new keys are added with `||`: jsonb_build_object takes at most 100 arguments). Apply from this file exactly as written.

ALTER TABLE public.project_formats ADD COLUMN IF NOT EXISTS required_roles text[] NOT NULL DEFAULT '{}';
UPDATE public.project_formats SET required_roles = '{Director,Producer,First assistant director}' WHERE name IN ('Feature', 'Short Film') AND required_roles = '{}';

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
  ) || jsonb_build_object(
    'crew_roles_required', (select coalesce(cardinality(f.required_roles), 0) from public.project_formats f where f.name = p.project_type),
    'crew_roles_filled', (select count(*) from public.project_formats f, unnest(f.required_roles) as rr(role_name)
                           where f.name = p.project_type
                             and exists (select 1 from public.project_crew pc
                                          where pc.project_id = p.id and coalesce(pc.status, 'confirmed') = 'confirmed'
                                            and lower(btrim(coalesce(pc.craft, ''))) = lower(btrim(rr.role_name)))),
    'crew_roles_missing', (select coalesce(jsonb_agg(rr.role_name), '[]'::jsonb) from public.project_formats f, unnest(f.required_roles) as rr(role_name)
                           where f.name = p.project_type
                             and not exists (select 1 from public.project_crew pc
                                              where pc.project_id = p.id and coalesce(pc.status, 'confirmed') = 'confirmed'
                                                and lower(btrim(coalesce(pc.craft, ''))) = lower(btrim(rr.role_name))))
  )
  from public.projects p
  where p.id = p_project;
$function$;
