-- A stored call-sheet reminder says the date, not "Today" / "Tomorrow".
-- The notice sits in the bell for days; a relative word is wrong the next
-- morning. Same function, same grants, same hourly cron job; only the title.
CREATE OR REPLACE FUNCTION public.send_call_sheet_reminders()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  s public.call_sheets;
  who uuid;
  n integer := 0;
  project_title text;
  day_label text;
begin
  for s in select * from public.call_sheets
            where version > 0 and reminded_at is null and shoot_date between current_date and current_date + 1
            for update skip locked loop
    select p.title into project_title from public.projects p where p.id = s.project_id;
    day_label := to_char(s.shoot_date, 'FMDy FMMon FMDD');
    for who in select internal.call_sheet_recipients(s.project_id) loop
      insert into public.notifications (user_id, type, title, body, link, created_by)
      values (who, 'call_sheet', left(format('%s: %s, Day %s', day_label, project_title, s.shoot_day), 200),
              internal.call_sheet_message(s.issued, null, s.project_id, who, null), '/call/' || s.id, null);
      n := n + 1;
    end loop;
    perform set_config('mc.issuing_call_sheet', 'on', true);
    update public.call_sheets set reminded_at = now() where id = s.id;
    perform set_config('mc.issuing_call_sheet', 'off', true);
  end loop;
  return n;
end;
$function$;
