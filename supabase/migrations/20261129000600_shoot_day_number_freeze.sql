-- Owner decision, 2026-11-29 (BACKLOG 3.18): shoot days renumber until a call sheet is issued, then the number is fixed.
-- A sent sheet says "Day 3" to the crew, so neither the sheet nor its day can be given another number afterwards.
-- Which scenes shoot that day can still change (a sheet that goes out of date is already announced).

CREATE FUNCTION internal.call_sheets_number_frozen()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  raise exception 'Day % has a sent call sheet, so its number is fixed', old.shoot_day using errcode = '55000';
end;
$function$;
REVOKE ALL ON FUNCTION internal.call_sheets_number_frozen() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER call_sheets_number_frozen BEFORE UPDATE OF shoot_day ON public.call_sheets
  FOR EACH ROW WHEN (OLD.issued_at IS NOT NULL AND NEW.shoot_day IS DISTINCT FROM OLD.shoot_day)
  EXECUTE FUNCTION internal.call_sheets_number_frozen();

CREATE FUNCTION internal.shoot_days_number_frozen()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  -- Definer: the answer must not depend on which call sheets the writer may read. It reads only whether this day's sheet was sent.
  if exists (select 1 from public.call_sheets c
              where c.project_id = old.project_id and c.shoot_day = old.day_number and c.issued_at is not null) then
    raise exception 'Day % has a sent call sheet, so its number is fixed', old.day_number using errcode = '55000';
  end if;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.shoot_days_number_frozen() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER shoot_days_number_frozen BEFORE UPDATE OF day_number ON public.shoot_days
  FOR EACH ROW WHEN (NEW.day_number IS DISTINCT FROM OLD.day_number)
  EXECUTE FUNCTION internal.shoot_days_number_frozen();
