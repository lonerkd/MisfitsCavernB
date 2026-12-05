-- One path (BACKLOG 3.57, slice 1): steps that prove themselves. project_progress gains the facts the Guide's hand-ticked steps
-- can be read from: how many scenes the team has table-read (`scenes_read`) and the state of the paperwork list
-- (`documents`, `documents_done`, `documents_open`). Same function, same privileges, still SECURITY INVOKER. The paperwork counts
-- are what the viewer's own row-level security lets them read (the documents policy: people who run the project, plus rows attached
-- to the viewer), so for a crew member they are a partial list; the Guide therefore only reads them for the person who ticks the step.
-- Nothing else changes.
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
    'scenes', (select count(*) from public.scenes sc where sc.project_id = p.id and sc.removed_at is null),
    'scenes_wrapped', (select count(*) from public.scenes sc
                        where sc.project_id = p.id and sc.removed_at is null and sc.status = 'wrapped'),
    'scenes_read', (select count(*) from public.scenes sc
                     where sc.project_id = p.id and sc.removed_at is null and sc.read_at is not null),
    'documents', (select count(*) from public.project_documents d where d.project_id = p.id),
    'documents_done', (select count(*) from public.project_documents d where d.project_id = p.id and d.status = 'done'),
    'documents_open', (select count(*) from public.project_documents d where d.project_id = p.id and d.status in ('needed', 'pending')),
    'beats', (select count(*) from public.project_beats b where b.project_id = p.id),
    'media', (select count(*) from public.media m where m.project_id = p.id),
    'media_shared', (select count(*) from public.media m where m.project_id = p.id and m.shared),
    'crew', (select count(*) from public.project_crew pc where pc.project_id = p.id),
    'crew_confirmed', (select count(*) from public.project_crew pc where pc.project_id = p.id and coalesce(pc.status, 'confirmed') = 'confirmed'),
    'castings', (select count(*) from public.character_castings cc where cc.project_id = p.id),
    'cast_roles', (select count(distinct sc2.character_id) from public.scene_characters sc2 where sc2.project_id = p.id),
    'cast_roles_cast', (select count(distinct sc2.character_id) from public.scene_characters sc2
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
    'stages', (select count(*) from public.post_items pi where pi.project_id = p.id and pi.kind = 'stage'),
    'stages_done', (select count(*) from public.post_items pi where pi.project_id = p.id and pi.kind = 'stage' and pi.status = 'done'
                      and (pi.step_key is null or cardinality(public.post_step_blockers(p.id, pi.step_key, pi.kind, pi.asset_media_id is not null or pi.asset_url is not null)) = 0)),
    'deliverables', (select count(*) from public.post_items pi where pi.project_id = p.id and pi.kind = 'deliverable'),
    'deliverables_done', (select count(*) from public.post_items pi where pi.project_id = p.id and pi.kind = 'deliverable' and pi.status = 'done'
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
