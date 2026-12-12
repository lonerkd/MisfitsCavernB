-- A companion format's approval gate asks for that format's own work (BACKLOG, the companion approval item; owner left
-- the call to Claude, 2026-12-12). Until now every gate read internal.approval_pending(project), which counts every
-- script sent for review, so approving the feature's script also passed an Advertising companion's gate with no copy
-- ever sent.
--
-- Decided: approval is of each pack's own work. A pack's work is the scripts in its own script format; for Advertising
-- and Copywriting it is their deliverables, as internal.approval_pending already reads for them. The main format also
-- keeps every script no companion claims, so a project with no companions is gated exactly as before. An approval does
-- not carry from one gate to the next on its own: the gate reads each script's latest sent version, so new work sent
-- for review asks again.
--
-- internal.approval_pending(uuid) is left as it is. internal.projects_approval_gate() keeps its name, signature, owner,
-- grants and search_path (on the SECURITY DEFINER allowlist); only its body changes.
-- Persona test: tests/integration/approval-gates.test.ts ("companion formats").

-- How many things the client still owes on one pack's work (0 when it is all approved and confirmed, 1 when none of it
-- has been sent). p_main: the project's own format, which also owns every script whose format no companion claims
-- (p_claimed, the companions' script formats).
CREATE FUNCTION internal.approval_pending_for(p_project uuid, p_pack text, p_main boolean, p_claimed text[])
 RETURNS integer
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
  own text;
  outstanding integer;
begin
  if p_pack in ('Advertising', 'Copywriting') then
    if not exists (select 1 from public.deliverables d where d.project_id = p_project) then
      return 1;
    end if;
    select count(*) into outstanding
    from public.deliverables d
    left join lateral (
      select v.guest_decision, v.confirmed_at
      from public.item_versions v
      where v.script_id = d.script_id and v.project_id = d.project_id and v.status = 'sent'
      order by v.number desc
      limit 1
    ) latest on true
    where d.project_id = p_project
      and (latest.guest_decision is distinct from 'approved' or latest.confirmed_at is null);
    return outstanding;
  end if;
  select f.script_format into own from public.project_formats f where f.name = p_pack;
  with latest as (
    select distinct on (v.script_id) v.script_id, v.guest_decision, v.confirmed_at
    from public.item_versions v
    join public.scripts s on s.id = v.script_id
    where v.project_id = p_project and v.status = 'sent'
      and (s.format is not distinct from own
           or (p_main and (s.format is null or not (s.format = any (coalesce(p_claimed, '{}'::text[]))))))
    order by v.script_id, v.number desc
  )
  select case when count(*) = 0 then 1
              else (count(*) filter (where guest_decision is distinct from 'approved' or confirmed_at is null))::integer
         end
    into outstanding
    from latest;
  return outstanding;
end;
$function$;
REVOKE ALL ON FUNCTION internal.approval_pending_for(uuid, text, boolean, text[]) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION internal.projects_approval_gate()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  from_rank integer;
  to_rank integer;
  main_gates text[];
  main_format text;
  claimed text[];
  companion record;
begin
  -- System updates (migrations, the service role) are not people passing a gate.
  if (select auth.uid()) is null or new.status is not distinct from old.status then
    return new;
  end if;
  from_rank := internal.phase_rank(old.status);
  to_rank := internal.phase_rank(new.status);
  if to_rank <= from_rank then
    return new;
  end if;
  select f.approval_gates, f.script_format into main_gates, main_format from public.project_formats f where f.name = new.project_type;
  -- The script formats the companions (settings.packs, a list of format names; anything else is ignored) claim.
  select coalesce(array_agg(distinct f.script_format), '{}'::text[]) into claimed
  from public.project_formats f
  where jsonb_typeof(new.settings -> 'packs') = 'array'
    and f.name in (select jsonb_array_elements_text(new.settings -> 'packs'))
    and f.name is distinct from new.project_type
    and f.script_format is distinct from main_format;
  -- Any gated phase the move leaves (from_rank <= gate < to_rank) needs that pack's work approved.
  if exists (
    select 1 from unnest(coalesce(main_gates, '{}'::text[])) g
    where (case g when 'development' then 0 when 'pre-production' then 1 when 'production' then 2 else 3 end) between from_rank and to_rank - 1
  ) and internal.approval_pending_for(new.id, new.project_type, true, claimed) > 0 then
    raise exception 'The client has not approved this yet' using errcode = '55000';
  end if;
  for companion in
    select f.name
    from public.project_formats f
    where jsonb_typeof(new.settings -> 'packs') = 'array'
      and f.name in (select jsonb_array_elements_text(new.settings -> 'packs'))
      and f.name is distinct from new.project_type
      and exists (
        select 1 from unnest(f.approval_gates) g
        where (case g when 'development' then 0 when 'pre-production' then 1 when 'production' then 2 else 3 end) between from_rank and to_rank - 1
      )
    order by f.name
  loop
    if internal.approval_pending_for(new.id, companion.name, false, null) > 0 then
      raise exception 'The client has not approved the % work yet', companion.name using errcode = '55000';
    end if;
  end loop;
  return new;
end;
$function$;
