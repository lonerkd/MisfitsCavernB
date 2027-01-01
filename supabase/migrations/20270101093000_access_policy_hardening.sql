-- Access policy hardening (deep review #1911 P3 x2).

-- 1. project_items update: anyone who could open the project (including a viewer) could edit anyone's item, while
--    delete already required the creator or a shaper. Mirror delete: update your own items, or shape the project.
DROP POLICY "project items update" ON public.project_items;
CREATE POLICY "project items update" ON public.project_items FOR UPDATE TO authenticated
  USING ((created_by = (SELECT auth.uid())) OR internal.can_shape_project(project_id))
  WITH CHECK ((created_by = (SELECT auth.uid())) OR internal.can_shape_project(project_id));

-- 2. move_shoot_day: it is SECURITY INVOKER, so its row gates were the tables' RLS (can_access_project) alone: any
--    confirmed crew row, viewer included, could move a whole day's scenes and draft call sheet. Moving the schedule
--    is shaping, so the function refuses callers who cannot shape the project. Body otherwise unchanged from
--    20261205000500 (same signature, grants below); the spare-day parking and sent-sheet refusal are untouched.
CREATE OR REPLACE FUNCTION public.move_shoot_day(p_project uuid, p_from integer, p_to integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY INVOKER
 SET search_path TO ''
AS $function$
declare
  lo integer := least(p_from, p_to);
  hi integer := greatest(p_from, p_to);
  step integer := case when p_from < p_to then 1 else -1 end;
  sent integer;
  park integer;
  n integer;
begin
  if p_project is null or p_from is null or p_to is null or p_from < 1 or p_to < 1 or p_from > 1000 or p_to > 1000 then
    raise exception 'A shoot day is a number from 1 to 1000' using errcode = '22023';
  end if;
  -- internal.can_shape_project, inlined: an invoker function cannot use the internal schema (no USAGE grant for
  -- authenticated), and policies calling it are not a precedent. Same rule: the creator, or a confirmed lead or
  -- contributor on a project that is not private.
  if not (
    exists (select 1 from public.projects p where p.id = p_project and p.creator_id = (select auth.uid()))
    or exists (select 1 from public.project_crew c join public.projects p on p.id = c.project_id
               where c.project_id = p_project and c.user_id = (select auth.uid())
                 and c.role in ('lead', 'contributor') and coalesce(c.status, 'confirmed') = 'confirmed' and p.visibility <> 'private')
  ) then
    raise exception 'Only people who shape this project can move a shoot day' using errcode = '42501';
  end if;
  if p_from = p_to then
    return;
  end if;
  -- The caller sees the project's days and scenes only through RLS, so seeing none means there is nothing here they may move.
  if not exists (select 1 from public.shoot_days d where d.project_id = p_project)
     and not exists (select 1 from public.scenes s where s.project_id = p_project) then
    raise exception 'There is no schedule here you can change' using errcode = '42501';
  end if;

  select min(c.shoot_day) into sent from public.call_sheets c
   where c.project_id = p_project and c.issued_at is not null and c.shoot_day between lo and hi;
  if sent is not null then
    raise exception 'Day % has a sent call sheet, so its number is fixed', sent using errcode = '55000';
  end if;

  -- The scenes, in one statement. A scene with no day sits on Day 1 (the app's reading), so it moves with Day 1.
  update public.scenes s
     set shoot_day = case when coalesce(s.shoot_day, 1) = p_from then p_to else coalesce(s.shoot_day, 1) - step end
   where s.project_id = p_project and coalesce(s.shoot_day, 1) between lo and hi;

  -- Draft call sheets follow their scenes. A sheet's day is unique, so the moving sheet waits on a spare
  -- number while the others step along, each taking the date of the day it lands on.
  if exists (select 1 from public.call_sheets c where c.project_id = p_project and c.shoot_day between lo and hi) then
    select greatest(
             coalesce((select max(d.day_number) from public.shoot_days d where d.project_id = p_project), 0),
             coalesce((select max(c.shoot_day) from public.call_sheets c where c.project_id = p_project), 0),
             coalesce((select max(s.shoot_day) from public.scenes s where s.project_id = p_project), 0)) + 1
      into park;
    update public.call_sheets set shoot_day = park where project_id = p_project and shoot_day = p_from;
    n := p_from + step;
    while n <> p_to + step loop
      update public.call_sheets
         set shoot_day = n - step,
             shoot_date = (select d.shoot_date from public.shoot_days d where d.project_id = p_project and d.day_number = n - step)
       where project_id = p_project and shoot_day = n;
      n := n + step;
    end loop;
    update public.call_sheets
       set shoot_day = p_to,
           shoot_date = (select d.shoot_date from public.shoot_days d where d.project_id = p_project and d.day_number = p_to)
     where project_id = p_project and shoot_day = park;
    -- The spare number's day was made by the link trigger; nothing points at it now.
    delete from public.shoot_days d
     where d.project_id = p_project and d.day_number = park
       and not exists (select 1 from public.scenes s where s.shoot_day_id = d.id)
       and not exists (select 1 from public.call_sheets c where c.shoot_day_id = d.id);
  end if;
end;
$function$;
REVOKE EXECUTE ON FUNCTION public.move_shoot_day(uuid, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.move_shoot_day(uuid, integer, integer) TO authenticated;
