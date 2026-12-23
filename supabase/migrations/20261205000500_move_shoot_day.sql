-- Move a whole shoot day (BACKLOG 3.18, the film graph's shoot days): the 1st AD's "swap Day 3 and Day 4".
-- A day's number and date are its place in the calendar; what moves is the work booked on it:
-- its scenes, and its call sheet while that is still a draft. Moving Day 5 to Day 2 puts Day 5's
-- scenes on Day 2 and shifts Days 2 to 4 one later, each taking the date of the place it lands on.
-- Owner decision, 2026-11-29: a day with a sent call sheet keeps its number, so a move that would
-- shift one is refused (55000), the same refusal the freeze triggers give.
-- Security invoker: the scenes, call_sheets and shoot_days policies (internal.can_access_project) gate every row.

CREATE FUNCTION public.move_shoot_day(p_project uuid, p_from integer, p_to integer)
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
