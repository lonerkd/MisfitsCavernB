-- Notifications that pace themselves, and one that says a step is nearly done (BACKLOG 3.53, slices 3 and 4).
--
-- 1. The push sender now spaces a person's pushes: a daily cap and a minimum gap, both read from what that person's own reading
--    hours look like (read_at). It records why a push did not go out in push_skipped, so the check gains two reasons:
--      capped  the person already had the day's limit of pushes (a call sheet is never capped)
--      gap     another push had just gone to their phone (a call sheet is never spaced)
--    The notification itself is untouched: it is in the bell either way. Only the push sender writes these (the guard from
--    20261122000300 keeps a signed-in person's writes out), so no policy changes.
-- 2. milestone_near: the Path's "one step from done" for the three milestones whose last step is one named thing (a location left to
--    confirm, a permit left to clear, a role left to cast). A daily definer worker in internal (no grants), once per fact through
--    public.context_notices, one project's failure never stops the run, to the owner and the confirmed leads of a project that is not
--    private (a lead of a private project cannot open it). A format that skips the milestone, or a project with no phases, is left alone.
--    Apply from this file exactly as written.

ALTER TABLE public.notifications DROP CONSTRAINT notifications_push_skipped_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_push_skipped_check
  CHECK (push_skipped IS NULL OR push_skipped IN ('switched-off', 'quiet-hours', 'no-devices', 'failed', 'capped', 'gap'));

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
           (select count(distinct s2.character_id) from public.scene_characters s2 where s2.project_id = c.project_id)
    from (select distinct sc.project_id, sc.character_id from public.scene_characters sc) c
    join public.characters ch on ch.id = c.character_id
    where not exists (select 1 from public.character_castings cc where cc.project_id = c.project_id and cc.character_id = c.character_id)
      and (select count(distinct s2.character_id) from public.scene_characters s2 where s2.project_id = c.project_id) >= 2
      and (select count(distinct s2.character_id) from public.scene_characters s2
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

SELECT cron.schedule('notice-milestones-near', '20 14 * * *', 'select internal.notify_milestones_near()');
