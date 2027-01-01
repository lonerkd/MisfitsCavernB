-- Approval gates beyond scripts (BACKLOG 3.80 H leftover; CANON row 10).
--
-- internal.approval_pending_for read scripts only: a version of a thing (a track, an episode, a scene…) neither
-- passed nor blocked a gate. Now a pack that declares its kinds in project_formats.kinds gates on the latest sent
-- version of every thing of those kinds in the project too — the same rule as a script: approved by the client and
-- confirmed by the team. Boards stay out (no pack names one). Built-in packs whose kinds live in the app
-- (lib/os/kinds.ts, PACK_KINDS) declare none here, so they are unchanged; Advertising and Copywriting keep their
-- deliverable gate untouched.
--
-- Only the body changes: the name, signature, grants and search_path of internal.approval_pending_for stay as they
-- are; internal.projects_approval_gate (the SECURITY DEFINER trigger on the allowlist) is untouched and calls this.
-- Persona test: tests/integration/approval-gates.test.ts ("things of a pack's declared kinds").

CREATE OR REPLACE FUNCTION internal.approval_pending_for(p_project uuid, p_pack text, p_main boolean, p_claimed text[])
 RETURNS integer
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
  own text;
  own_kinds text[];
  subjects integer;
  waiting integer;
begin
  if p_pack in ('Advertising', 'Copywriting') then
    if not exists (select 1 from public.deliverables d where d.project_id = p_project) then
      return 1;
    end if;
    select count(*) into waiting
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
    return waiting;
  end if;

  select f.script_format into own from public.project_formats f where f.name = p_pack;

  -- The kinds this pack declares as its own: project_formats.kinds is a jsonb array of kind definitions.
  select coalesce(array_agg(distinct e ->> 'kind'), '{}'::text[]) into own_kinds
  from public.project_formats f
  cross join lateral jsonb_array_elements(case when jsonb_typeof(f.kinds) = 'array' then f.kinds else '[]'::jsonb end) e
  where f.name = p_pack and coalesce(e ->> 'kind', '') <> '';

  with latest as (
    select distinct on (v.script_id) v.script_id, v.guest_decision, v.confirmed_at
    from public.item_versions v
    join public.scripts s on s.id = v.script_id
    where v.project_id = p_project and v.status = 'sent'
      and (s.format is not distinct from own
           or (p_main and (s.format is null or not (s.format = any (coalesce(p_claimed, '{}'::text[]))))))
    order by v.script_id, v.number desc
  ),
  latest_things as (
    select distinct on (v.entity_id) v.entity_id, v.guest_decision, v.confirmed_at
    from public.item_versions v
    join public.entities e on e.id = v.entity_id and e.project_id = v.project_id
    where v.project_id = p_project and v.status = 'sent'
      and e.kind = any (own_kinds)
    order by v.entity_id, v.number desc
  ),
  sent as (
    select guest_decision, confirmed_at from latest
    union all
    select guest_decision, confirmed_at from latest_things
  )
  select count(*)::integer,
         (count(*) filter (where guest_decision is distinct from 'approved' or confirmed_at is null))::integer
    into subjects, waiting
  from sent;

  if subjects = 0 then
    return 1;
  end if;
  return waiting;
end;
$function$;
