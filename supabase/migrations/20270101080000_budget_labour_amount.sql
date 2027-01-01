-- Labour lines derive their amount in the database (deep review #1911 P2).
-- `kind = 'labour'` lines carry lab_days/lab_rate, but only the app wrote amount = days * rate, so any other
-- write (another client, a hand-written insert) could store an amount that disagreed. The per-diem branch of
-- internal.budget_items_derive() already derives pd_days * pd_rate * pd_people; add the labour branch so the
-- trigger, not the caller, owns the amount. Signature, grants and search_path are unchanged (body only).
CREATE OR REPLACE FUNCTION internal.budget_items_derive()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if new.kind = 'per_diem' then
    new.amount := round(coalesce(new.pd_days, 0) * coalesce(new.pd_rate, 0) * coalesce(new.pd_people, 0), 2);
  elsif new.kind = 'labour' then
    new.amount := round(coalesce(new.lab_days, 0) * coalesce(new.lab_rate, 0), 2);
  end if;
  if tg_op = 'INSERT' then
    new.fringe_amount := 0;
  else
    new.fringe_amount := internal.budget_fringe_for(new.id, new.amount);
  end if;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.budget_items_derive() FROM PUBLIC, anon, authenticated;
