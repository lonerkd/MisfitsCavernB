-- Permissions redesign, step 4: the schedule (plan §5.1).
--   shoot_days, call_sheets, call_sheet_calls, timeline_items   read: members; write: schedule.write (any member could before)
--   schedule_versions                                           schedule.write, read included (they are the planners' drafts)
--   issue_call_sheet                                            callsheet.issue (said "owner and leads", allowed any contributor)
--   project_availability (crew's dates away)                    schedule.write
--   project_tasks                                               project.contribute
--   set_log                                                     your own entry with project.contribute; anyone's with schedule.write
--   change_acknowledgements                                     yours; everyone's with schedule.write (who has seen a change)
-- The stale call sheet notice goes to the owner and everyone who can issue it again.

CREATE FUNCTION pg_temp.drop_policies(t text) RETURNS void LANGUAGE plpgsql AS $$
declare r record;
begin
  for r in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
    execute format('DROP POLICY %I ON public.%I', r.policyname, t);
  end loop;
end $$;

-- Read by members; written with any one of the capabilities in `caps` (add / change / remove each take their own list).
CREATE FUNCTION pg_temp.project_table(t text, add_caps text[], change_caps text[], remove_caps text[]) RETURNS void LANGUAGE plpgsql AS $$
declare
  a text := (select string_agg(format('internal.has_capability(project_id, %L)', c), ' OR ') from unnest(add_caps) c);
  u text := (select string_agg(format('internal.has_capability(project_id, %L)', c), ' OR ') from unnest(change_caps) c);
  d text := (select string_agg(format('internal.has_capability(project_id, %L)', c), ' OR ') from unnest(remove_caps) c);
begin
  perform pg_temp.drop_policies(t);
  execute format('CREATE POLICY "%s read" ON public.%I FOR SELECT TO authenticated USING (internal.can_access_project(project_id))', t, t);
  execute format('CREATE POLICY "%s add" ON public.%I FOR INSERT TO authenticated WITH CHECK (%s)', t, t, a);
  execute format('CREATE POLICY "%s change" ON public.%I FOR UPDATE TO authenticated USING (%s) WITH CHECK (%s)', t, t, u, u);
  execute format('CREATE POLICY "%s remove" ON public.%I FOR DELETE TO authenticated USING (%s)', t, t, d);
end $$;

SELECT pg_temp.project_table('shoot_days', ARRAY['schedule.write'], ARRAY['schedule.write'], ARRAY['schedule.write']);
SELECT pg_temp.project_table('call_sheets', ARRAY['schedule.write'], ARRAY['schedule.write'], ARRAY['schedule.write']);
SELECT pg_temp.project_table('call_sheet_calls', ARRAY['schedule.write'], ARRAY['schedule.write'], ARRAY['schedule.write']);
SELECT pg_temp.project_table('timeline_items', ARRAY['schedule.write'], ARRAY['schedule.write'], ARRAY['schedule.write']);
SELECT pg_temp.project_table('project_tasks', ARRAY['project.contribute'], ARRAY['project.contribute'], ARRAY['project.contribute']);

SELECT pg_temp.drop_policies('schedule_versions');
CREATE POLICY "schedule_versions read" ON public.schedule_versions FOR SELECT TO authenticated
  USING (internal.has_capability(project_id, 'schedule.write'));
CREATE POLICY "schedule_versions add" ON public.schedule_versions FOR INSERT TO authenticated
  WITH CHECK (internal.has_capability(project_id, 'schedule.write') AND created_by = (SELECT auth.uid()));
CREATE POLICY "schedule_versions remove" ON public.schedule_versions FOR DELETE TO authenticated
  USING (internal.has_capability(project_id, 'schedule.write'));

SELECT pg_temp.drop_policies('set_log');
CREATE POLICY "set_log read" ON public.set_log FOR SELECT TO authenticated USING (internal.can_access_project(project_id));
CREATE POLICY "set_log add" ON public.set_log FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'project.contribute'));
CREATE POLICY "set_log change" ON public.set_log FOR UPDATE TO authenticated
  USING ((created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'project.contribute')) OR internal.has_capability(project_id, 'schedule.write'))
  WITH CHECK ((created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'project.contribute')) OR internal.has_capability(project_id, 'schedule.write'));
CREATE POLICY "set_log remove" ON public.set_log FOR DELETE TO authenticated
  USING ((created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'project.contribute')) OR internal.has_capability(project_id, 'schedule.write'));

SELECT pg_temp.drop_policies('change_acknowledgements');
CREATE POLICY "change_acknowledgements read" ON public.change_acknowledgements FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR internal.has_capability(project_id, 'schedule.write'));
CREATE POLICY "change_acknowledgements add" ON public.change_acknowledgements FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND internal.can_access_project(project_id));
CREATE POLICY "change_acknowledgements remove" ON public.change_acknowledgements FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- Who on a production is away between two dates: dates only, for the people who plan it.
CREATE OR REPLACE FUNCTION public.project_availability(p_project uuid, p_from date DEFAULT CURRENT_DATE, p_to date DEFAULT (CURRENT_DATE + 400))
 RETURNS TABLE(user_id uuid, starts_on date, ends_on date)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select u.user_id, u.starts_on, u.ends_on
    from public.unavailability u
   where internal.has_capability(p_project, 'schedule.write')
     and u.ends_on >= p_from and u.starts_on <= p_to
     and (u.user_id = (select p.creator_id from public.projects p where p.id = p_project)
          or exists (select 1 from public.project_crew c
                      where c.project_id = p_project and c.user_id = u.user_id and c.status = 'confirmed'))
   order by u.starts_on, u.user_id;
$function$;

CREATE OR REPLACE FUNCTION public.issue_call_sheet(p_sheet uuid, p_note text DEFAULT NULL)
 RETURNS public.call_sheets
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  s public.call_sheets;
  snap jsonb;
  prev jsonb;
  who uuid;
  me uuid := (select auth.uid());
  note text := nullif(btrim(coalesce(p_note, '')), '');
  title text;
  project_title text;
  reminded timestamptz;
begin
  select * into s from public.call_sheets where id = p_sheet for update;
  if not found or not internal.can_access_project(s.project_id) then
    raise exception 'Call sheet not found' using errcode = 'P0002';
  end if;
  perform internal.require_capability(s.project_id, 'callsheet.issue');
  if s.shoot_date is null then
    raise exception 'Date the shoot day before issuing its call sheet' using errcode = '22023';
  end if;
  if char_length(note) > 500 then
    raise exception 'Keep the note under 500 characters' using errcode = '22023';
  end if;

  snap := internal.call_sheet_snapshot(s.id);
  prev := s.issued;
  if prev is not null and prev = snap and note is null then
    raise exception 'Nothing has changed since v%', s.version using errcode = '22023';
  end if;
  -- A moved date earns a fresh reminder.
  reminded := s.reminded_at;
  if (prev->>'shoot_date') is distinct from (snap->>'shoot_date') then
    reminded := null;
  end if;

  perform set_config('mc.issuing_call_sheet', 'on', true);
  update public.call_sheets
     set version = version + 1, issued_at = now(), issued_by = me, issued = snap, reminded_at = reminded
   where id = s.id
  returning * into s;
  perform set_config('mc.issuing_call_sheet', 'off', true);

  select p.title into project_title from public.projects p where p.id = s.project_id;
  title := format('%s — call sheet · Day %s · %s', project_title, s.shoot_day, to_char(s.shoot_date, 'Dy FMDD Mon'));
  if s.version > 1 then
    title := format('%s — revised call sheet (v%s) · Day %s · %s', project_title, s.version, s.shoot_day, to_char(s.shoot_date, 'Dy FMDD Mon'));
  end if;

  for who in select internal.call_sheet_recipients(s.project_id) loop
    continue when who = me;
    insert into public.notifications (user_id, type, title, body, link, created_by)
    values (who, 'call_sheet', left(title, 200), internal.call_sheet_message(snap, prev, s.project_id, who, note), '/call/' || s.id, me);
  end loop;
  return s;
end;
$function$;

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
    select s.id, s.project_id, s.shoot_day, s.version, s.issued, s.issued_by,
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
        -- Everyone who can issue it again.
        select pc.user_id from public.project_crew pc
         where pc.project_id = r.project_id and internal.member_has_capability(r.project_id, pc.user_id, 'callsheet.issue')
      ) x;
      sent := sent + 1;
    exception when others then
      -- One project's failure must not stop the rest of the run (its notice row is rolled back, so it is tried again).
      raise warning 'notify_stale_call_sheets: project %: % %', r.project_id, sqlstate, sqlerrm;
    end;
  end loop;
  return sent;
end;
$function$;

-- The helpers above are for this file only (one session runs every migration).
DROP FUNCTION pg_temp.drop_policies(text);
DROP FUNCTION pg_temp.project_table(text, text[], text[], text[]);
