-- More context notifications from the film graph (BACKLOG 3.53, slice 3), after the shoot-soon permit one (20261123000300). Same pattern:
-- a daily definer worker in internal (no grants), once per fact through public.context_notices, one project's failure never stops the
-- run. They go to the people who can act, and never to a lead of a private project (who cannot open it).
--
--   call_sheet_stale  An issued call sheet for today or the next three days (by its issued date or its draft date) no longer matches
--                     what went out, so the crew hold an old one. Owner and confirmed leads (who issue). Once per issued version. Not the
--                     'call_sheet' type: that one is never held by quiet hours and goes to the crew.
--   cut_notes         The picture-lock step is due today or in the next three days, and the latest cut is not locked and has open notes.
--                     Owner (who locks) and confirmed leads. Once per cut and due date.
--   budget_changed    The budget no longer has the total or line count the owner approved (the rule the Money tool shows). The owner only
--                     (who approves). Once per approval; approving again starts a new one.
--
-- Also fixed here, in the permit worker: (1) distinct on (project, location, date) did not order by day_number, so with two shoot days
-- on one date at one place the day it named was whichever row came first; it now names the lowest. (2) It told a lead of a private
-- project, who cannot open it; it no longer does.

CREATE OR REPLACE FUNCTION internal.notify_stale_call_sheets()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r record;
  snap jsonb;
  changed text[];
  sent integer := 0;
begin
  for r in
    select s.id, s.project_id, s.shoot_day, s.version, s.issued,
           p.title as project_title, p.creator_id, p.visibility
    from public.call_sheets s
    join public.projects p on p.id = s.project_id
    where s.version > 0
      and (s.shoot_date between current_date and current_date + 3
           or (s.issued->>'shoot_date')::date between current_date and current_date + 3)
  loop
    begin
      snap := internal.call_sheet_snapshot(r.id);
      -- A sheet issued before calls were filed by character id has no cast_by_id: that alone is not a change (as in the app).
      if not (r.issued ? 'cast_by_id') then snap := snap - 'cast_by_id'; end if;
      if snap = r.issued then continue; end if;
      select array_agg(f.label order by f.ord) into changed
      from (
        select min(v.ord) as ord, v.label
        from (values
          (1, 'shoot_date', 'date'), (2, 'general_call', 'general call'), (3, 'shooting_call', 'shooting call'),
          (4, 'estimated_wrap', 'wrap'), (5, 'location_address', 'location'), (6, 'weather', 'weather'), (7, 'notes', 'notes'),
          (8, 'calls', 'individual calls'), (9, 'cast_calls', 'individual calls'), (10, 'cast_by_id', 'individual calls'),
          (11, 'hospital_name', 'emergency details'), (12, 'hospital_address', 'emergency details'),
          (13, 'hospital_phone', 'emergency details'), (14, 'police_phone', 'emergency details'), (15, 'medic', 'emergency details')
        ) v(ord, key, label)
        where (snap->v.key) is distinct from (r.issued->v.key)
          and (v.key <> 'cast_by_id' or r.issued ? 'cast_by_id')
        group by v.label
      ) f;
      insert into public.context_notices (project_id, kind, key)
        values (r.project_id, 'call-sheet-stale', r.id::text || ':' || r.version::text)
        on conflict do nothing;
      if not found then continue; end if;
      insert into public.notifications (user_id, type, title, body, link, created_by)
      select x.uid, 'call_sheet_stale',
             left('Call sheet out of date: Day ' || r.shoot_day::text, 120),
             left(coalesce(r.project_title, 'A project') || ': the Day ' || r.shoot_day::text || ' call sheet changed after v' || r.version::text
                  || ' was issued for ' || (r.issued->>'shoot_date') || ' (' || coalesce(array_to_string(changed, ', '), 'details')
                  || '). The crew still have v' || r.version::text || ' until it is issued again.', 400),
             '/studio?project=' || r.project_id::text || '&tab=production&view=schedule',
             null::uuid
      from (
        select r.creator_id as uid where r.creator_id is not null
        union
        select pc.user_id from public.project_crew pc
         where pc.project_id = r.project_id and pc.user_id is not null and pc.role = 'lead'
           and coalesce(pc.status, 'confirmed') = 'confirmed' and r.visibility <> 'private'
      ) x;
      sent := sent + 1;
    exception when others then
      -- One project's failure must not stop the rest of the run (its notice row is rolled back, so it is tried again).
      null;
    end;
  end loop;
  return sent;
end;
$function$;
REVOKE ALL ON FUNCTION internal.notify_stale_call_sheets() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION internal.notify_open_cut_notes()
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
    select i.project_id, i.due_date, c.id as cut_id, c.title as cut_title, n.open_notes,
           p.title as project_title, p.creator_id, p.visibility
    from public.post_items i
    join public.projects p on p.id = i.project_id
    cross join lateral (
      select k.id, k.title, k.locked_at from public.post_cuts k
       where k.project_id = i.project_id order by k.created_at desc, k.id limit 1
    ) c
    cross join lateral (
      select count(*) as open_notes from public.post_notes pn where pn.cut_id = c.id and pn.resolved_at is null
    ) n
    where i.step_key = 'picture-lock' and i.status <> 'done'
      and i.due_date between current_date and current_date + 3
      and c.locked_at is null and n.open_notes > 0
  loop
    begin
      insert into public.context_notices (project_id, kind, key)
        values (r.project_id, 'cut-notes-open', r.cut_id::text || ':' || r.due_date::text)
        on conflict do nothing;
      if not found then continue; end if;
      insert into public.notifications (user_id, type, title, body, link, created_by)
      select x.uid, 'cut_notes',
             left(r.open_notes::text || case when r.open_notes = 1 then ' note' else ' notes' end || ' open on ' || r.cut_title, 120),
             left(coalesce(r.project_title, 'A project') || ': picture lock is due ' || r.due_date::text || ', and the cut "' || r.cut_title
                  || '" still has ' || r.open_notes::text || case when r.open_notes = 1 then ' open note.' else ' open notes.' end, 400),
             '/studio?project=' || r.project_id::text || '&tab=post',
             null::uuid
      from (
        select r.creator_id as uid where r.creator_id is not null
        union
        select pc.user_id from public.project_crew pc
         where pc.project_id = r.project_id and pc.user_id is not null and pc.role = 'lead'
           and coalesce(pc.status, 'confirmed') = 'confirmed' and r.visibility <> 'private'
      ) x;
      sent := sent + 1;
    exception when others then
      -- One project's failure must not stop the rest of the run (its notice row is rolled back, so it is tried again).
      null;
    end;
  end loop;
  return sent;
end;
$function$;
REVOKE ALL ON FUNCTION internal.notify_open_cut_notes() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION internal.notify_budget_changed()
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
    select p.id as project_id, p.title as project_title, p.creator_id, p.budget_approved_at,
           p.budget_approved_total, p.budget_approved_lines, b.total, b.lines
    from public.projects p
    cross join lateral (
      select coalesce(sum(i.amount + i.fringe_amount), 0) as total, count(*)::int as lines
      from public.budget_items i where i.project_id = p.id
    ) b
    where p.budget_approved_at is not null and p.creator_id is not null
      and (b.total is distinct from coalesce(p.budget_approved_total, 0) or b.lines is distinct from coalesce(p.budget_approved_lines, 0))
  loop
    begin
      insert into public.context_notices (project_id, kind, key)
        values (r.project_id, 'budget-changed', extract(epoch from r.budget_approved_at)::text)
        on conflict do nothing;
      if not found then continue; end if;
      insert into public.notifications (user_id, type, title, body, link, created_by)
      values (r.creator_id, 'budget_changed',
              left('Budget changed since approval: ' || coalesce(r.project_title, 'a project'), 120),
              left(coalesce(r.project_title, 'A project') || ': the budget approved on ' || (r.budget_approved_at at time zone 'UTC')::date::text
                   || ' was ' || to_char(coalesce(r.budget_approved_total, 0), 'FM999,999,999,990.00') || ' (lines: ' || coalesce(r.budget_approved_lines, 0)::text
                   || '). It is now ' || to_char(r.total, 'FM999,999,999,990.00') || ' (lines: ' || r.lines::text || ').', 400),
              '/studio?project=' || r.project_id::text || '&tab=production&view=money', null::uuid);
      sent := sent + 1;
    exception when others then
      -- One project's failure must not stop the rest of the run (its notice row is rolled back, so it is tried again).
      null;
    end;
  end loop;
  return sent;
end;
$function$;
REVOKE ALL ON FUNCTION internal.notify_budget_changed() FROM PUBLIC, anon, authenticated;

-- The permit worker, with the two fixes above.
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
    select distinct on (d.project_id, l.id, d.shoot_date)
           d.project_id, d.day_number, d.shoot_date, l.id as location_id, l.name as place, l.permit,
           p.title as project_title, p.creator_id, p.visibility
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
        values (r.project_id, 'permit-open', r.location_id::text || ':' || r.shoot_date::text)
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
         where pc.project_id = r.project_id and pc.user_id is not null and pc.role = 'lead' and coalesce(pc.status, 'confirmed') = 'confirmed' and r.visibility <> 'private'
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

SELECT cron.schedule('notice-stale-call-sheets', '5 14 * * *', 'select internal.notify_stale_call_sheets()');
SELECT cron.schedule('notice-open-cut-notes', '10 14 * * *', 'select internal.notify_open_cut_notes()');
SELECT cron.schedule('notice-budget-changed', '15 14 * * *', 'select internal.notify_budget_changed()');
