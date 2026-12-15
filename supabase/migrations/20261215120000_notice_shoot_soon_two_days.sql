-- The shoot-soon permit notice (20261123000300) took one row per (project, location, date), so a second shoot day on the same date at the
-- same place (a split day, a night shoot after a day shoot) was never named. It now takes one row per shoot day. The notice key stays
-- `<location>:<date>` for the earliest day of that date, which is what production already holds (nothing is sent twice for a notice that
-- went out), and a later day on the same date at the same place gets `<location>:<date>:<day number>`.
-- Only the function body changes; the table, the grants and the cron schedule are as they were.

CREATE OR REPLACE FUNCTION internal.notify_shoot_soon_permits()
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
    select distinct on (d.project_id, l.id, d.shoot_date, d.day_number)
           d.project_id, d.day_number, d.shoot_date, l.id as location_id, l.name as place, l.permit,
           p.title as project_title, p.creator_id,
           d.day_number = min(d.day_number) over (partition by d.project_id, l.id, d.shoot_date) as first_of_date
    from public.shoot_days d
    join public.scenes s on s.shoot_day_id = d.id and s.project_id = d.project_id and s.removed_at is null
    join public.project_locations l on l.id = s.location_id and l.project_id = s.project_id
    join public.projects p on p.id = d.project_id
    where d.shoot_date between current_date and current_date + 3
      and l.permit in ('needed', 'applied')
    order by d.project_id, l.id, d.shoot_date, d.day_number
  loop
    begin
      -- Atomic: only the run that inserts the row sees it, so two overlapping runs notify once.
      insert into public.context_notices (project_id, kind, key)
        values (r.project_id, 'permit-open',
                r.location_id::text || ':' || r.shoot_date::text || case when r.first_of_date then '' else ':' || r.day_number::text end)
        on conflict do nothing;
      if not found then continue; end if;
      insert into public.notifications (user_id, type, title, body, link, created_by)
      select distinct x.uid, 'permit',
             left('Permit still open for ' || r.place, 120),
             left(coalesce(r.project_title, 'A project') || ': Day ' || r.day_number::text || ' shoots at ' || r.place || ' on ' || r.shoot_date::text
                  || ', and its permit is still ' || case when r.permit = 'applied' then 'waiting on an answer.' else 'needed.' end, 300),
             '/studio?project=' || r.project_id::text || '&tab=production&view=locations',
             null::uuid
      from (
        select r.creator_id as uid where r.creator_id is not null
        union
        select pc.user_id from public.project_crew pc
         where pc.project_id = r.project_id and pc.user_id is not null and pc.role = 'lead' and coalesce(pc.status, 'confirmed') = 'confirmed'
      ) x;
      sent := sent + 1;
    exception when others then
      -- One project's failure must not stop the rest of the run.
      null;
    end;
  end loop;
  return sent;
end;
$function$;
REVOKE ALL ON FUNCTION internal.notify_shoot_soon_permits() FROM PUBLIC, anon, authenticated;
