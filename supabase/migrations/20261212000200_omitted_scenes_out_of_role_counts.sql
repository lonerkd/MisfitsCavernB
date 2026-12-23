-- Omitted scenes stay out of the role counts too (BACKLOG 3.65). 20261207000900 took omitted scenes out of the scene counts,
-- but a character who appears only in an omitted (or removed) scene still counted as a role: the Path's "cast complete" waited on
-- a role nobody will shoot, and the "one role left to cast" notice could name it. `project_progress` ('cast_roles',
-- 'cast_roles_cast') and `internal.notify_milestones_near` (its casting branch) now count a character only through a scene that is
-- in the script. Both are otherwise exactly as they were (20261207000900 and 20261206000600): same security, same grants.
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

CREATE OR REPLACE FUNCTION internal.notify_milestones_near()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r record;
  sent integer := 0;
begin
  for r in
    -- One location left to confirm, when the others already are (two or more in all: one of one is not "nearly").
    select l.project_id, 'locations' as milestone, l.id::text as fact, l.name as thing, 'location' as noun,
           '/studio?project=' || l.project_id::text || '&tab=production&view=locations' as link,
           (select count(*) from public.project_locations a where a.project_id = l.project_id) as total
    from public.project_locations l
    where l.status is distinct from 'confirmed'
      and (select count(*) from public.project_locations a where a.project_id = l.project_id) >= 2
      and (select count(*) from public.project_locations a where a.project_id = l.project_id and a.status is distinct from 'confirmed') = 1
    union all
    -- One permit left to clear.
    select l.project_id, 'permits', l.id::text, l.name, 'permit',
           '/studio?project=' || l.project_id::text || '&tab=production&view=paperwork',
           (select count(*) from public.project_locations a where a.project_id = l.project_id)
    from public.project_locations l
    where l.permit in ('needed', 'applied')
      and (select count(*) from public.project_locations a where a.project_id = l.project_id) >= 2
      and (select count(*) from public.project_locations a where a.project_id = l.project_id and a.permit in ('needed', 'applied')) = 1
    union all
    -- One role in the film left to cast, when every other character who is in a scene has someone cast.
    select c.project_id, 'casting-complete', c.character_id::text, ch.name, 'role',
           '/studio?project=' || c.project_id::text || '&tab=production&view=cast',
           (select count(distinct s2.character_id) from public.scene_characters s2 join public.scenes sn on sn.id = s2.scene_id and sn.removed_at is null and not sn.omitted where s2.project_id = c.project_id)
    from (select distinct sc.project_id, sc.character_id from public.scene_characters sc
          join public.scenes sn on sn.id = sc.scene_id and sn.removed_at is null and not sn.omitted) c
    join public.characters ch on ch.id = c.character_id
    where not exists (select 1 from public.character_castings cc where cc.project_id = c.project_id and cc.character_id = c.character_id)
      and (select count(distinct s2.character_id) from public.scene_characters s2 join public.scenes sn on sn.id = s2.scene_id and sn.removed_at is null and not sn.omitted where s2.project_id = c.project_id) >= 2
      and (select count(distinct s2.character_id) from public.scene_characters s2
            join public.scenes sn on sn.id = s2.scene_id and sn.removed_at is null and not sn.omitted
            where s2.project_id = c.project_id
              and not exists (select 1 from public.character_castings cc2 where cc2.project_id = c.project_id and cc2.character_id = s2.character_id)) = 1
  loop
    begin
      -- Skip a milestone the project's format leaves out, and a project with no phases at all.
      if exists (
        select 1 from public.projects p
        join public.project_formats f on f.name = p.project_type
        where p.id = r.project_id and (f.phased = false or r.milestone = any (f.skip_milestones))
      ) then continue; end if;
      insert into public.context_notices (project_id, kind, key)
        values (r.project_id, 'milestone-near', r.milestone || ':' || r.fact)
        on conflict do nothing;
      if not found then continue; end if;
      insert into public.notifications (user_id, type, title, body, link, created_by)
      select x.uid, 'milestone_near',
             left('One ' || r.noun || ' left: ' || r.thing, 120),
             left(coalesce(p.title, 'A project') || ': every other ' || case r.noun when 'role' then 'role' else 'location' end
                  || ' is done. ' || case r.noun
                      when 'location' then r.thing || ' is the last location still to confirm.'
                      when 'permit' then r.thing || ' is the last permit still open.'
                      else r.thing || ' is the last role in the film without someone cast.' end, 300),
             r.link,
             null::uuid
      from public.projects p
      cross join lateral (
        select p.creator_id as uid where p.creator_id is not null
        union
        select pc.user_id from public.project_crew pc
         where pc.project_id = p.id and pc.user_id is not null and pc.role = 'lead'
           and coalesce(pc.status, 'confirmed') = 'confirmed' and p.visibility <> 'private'
      ) x
      where p.id = r.project_id;
      sent := sent + 1;
    exception when others then
      -- One project's failure must not stop the rest of the run (its notice row is rolled back, so it is tried again).
      raise warning 'notify_milestones_near: project %: % %', r.project_id, sqlstate, sqlerrm;
    end;
  end loop;
  return sent;
end;
$function$;
REVOKE ALL ON FUNCTION internal.notify_milestones_near() FROM PUBLIC, anon, authenticated;
