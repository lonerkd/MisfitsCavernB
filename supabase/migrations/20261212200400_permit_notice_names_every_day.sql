-- The shoot-soon permit notice names every shoot day at that place on that date (BACKLOG 3.55).
--
-- internal.notify_shoot_soon_permits() (20261123000300, last changed in 20261129000200) took one row per project,
-- location and date (distinct on), so when two shoot days use the same place on the same date (a second unit, a split
-- day) the notice named the lowest day and the other was never mentioned. Now the days are gathered into the one notice
-- ("Days 3 and 4 shoot at DOCK on ..."). The once-per-fact key stays location:date, so a notice already sent is not sent
-- again; the permit is one fact per place and date, which is what the key records.
-- Same name, signature, owner, SECURITY DEFINER and search_path (on the definer allowlist); only the body changes.
-- Test: tests/integration/notice-shoot-soon.test.ts ("two days at one place on one date").

CREATE OR REPLACE FUNCTION internal.notify_shoot_soon_permits()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r record;
  sent integer := 0;
  days_text text;
begin
  for r in
    select d.project_id, d.shoot_date, l.id as location_id, l.name as place, l.permit,
           p.title as project_title, p.creator_id, p.visibility,
           array_agg(distinct d.day_number order by d.day_number) as day_numbers
    from public.shoot_days d
    join public.scenes s on s.shoot_day_id = d.id and s.project_id = d.project_id and s.removed_at is null
    join public.project_locations l on l.id = s.location_id and l.project_id = s.project_id
    join public.projects p on p.id = d.project_id
    where d.shoot_date between current_date and current_date + 3
      and l.permit in ('needed', 'applied')
    group by d.project_id, d.shoot_date, l.id, l.name, l.permit, p.title, p.creator_id, p.visibility
    order by d.project_id, l.id, d.shoot_date
  loop
    begin
      -- Atomic: only the run that inserts the row sees it, so two overlapping runs notify once.
      insert into public.context_notices (project_id, kind, key)
        values (r.project_id, 'permit-open', r.location_id::text || ':' || r.shoot_date::text)
        on conflict do nothing;
      if not found then continue; end if;
      -- "Day 3", "Days 3 and 4", "Days 3, 4 and 5".
      days_text := case
        when cardinality(r.day_numbers) = 1 then 'Day ' || r.day_numbers[1]::text
        else 'Days ' || array_to_string(r.day_numbers[1:cardinality(r.day_numbers) - 1], ', ')
             || ' and ' || r.day_numbers[cardinality(r.day_numbers)]::text
      end;
      insert into public.notifications (user_id, type, title, body, link, created_by)
      select distinct x.uid, 'permit',
             left('Permit still open for ' || r.place, 120),
             left(coalesce(r.project_title, 'A project') || ': ' || days_text || ' shoot' || case when cardinality(r.day_numbers) = 1 then 's' else '' end
                  || ' at ' || r.place || ' on ' || r.shoot_date::text
                  || ', and its permit is still ' || case when r.permit = 'applied' then 'waiting on an answer.' else 'needed.' end, 300),
             '/studio?project=' || r.project_id::text || '&tab=production&view=locations',
             null::uuid
      from (
        select r.creator_id as uid where r.creator_id is not null
        union
        select pc.user_id from public.project_crew pc
         where pc.project_id = r.project_id and pc.user_id is not null and pc.role = 'lead' and coalesce(pc.status, 'confirmed') = 'confirmed' and r.visibility <> 'private'
      ) x;
      sent := sent + 1;
    exception when others then
      -- One project's failure must not stop the rest of the run.
      raise warning 'notify_shoot_soon_permits: project %: % %', r.project_id, sqlstate, sqlerrm;
    end;
  end loop;
  return sent;
end;
$function$;
