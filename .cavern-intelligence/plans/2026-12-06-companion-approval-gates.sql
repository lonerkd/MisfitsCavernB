-- DRAFT, not in supabase/migrations on purpose (2026-12-06): it was written in a cloud container that cannot run the local
-- Supabase stack, so it has not been run, and `supabase/schema.fingerprint` could not be regenerated for it (CI's drift check
-- would fail on it). A session with Docker moves it to supabase/migrations/<timestamp>_companion_approval_gates.sql, runs
-- `npm run db:reset`, `npm run db:drift -- --update`, `npm run db:types`, adds a persona test (below), and opens it solo.
--
-- Why: a project can carry companion formats (settings.packs, lib/os/packs.ts). The client-approval gates of the companions
-- apply as well as the main format's. The UI already unions them (components/progress/PhasePanel.tsx via gatesFor); this makes
-- the database enforce the same union, so no path can move the phase past a companion's gate.
--
-- The function and its trigger already exist (20261031000600_approval_gates.sql) and are already on the SECURITY DEFINER
-- allowlist, so this only replaces the body: same name, signature, owner, grants and search_path.
--
-- Persona test (tests/integration/approval-gates.test.ts): Sam owns a Feature project (no gates) with settings.packs =
-- ['Advertising'] (gate on pre-production). Moving it from pre-production to production is refused with 55000 until the client
-- approves; after approval it passes; with settings.packs = [] it passes at once; a name in packs that is not a format is ignored.

CREATE OR REPLACE FUNCTION internal.projects_approval_gate()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  gates text[];
  companion_gates text[];
  from_rank integer;
  to_rank integer;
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
  select f.approval_gates into gates from public.project_formats f where f.name = new.project_type;
  -- The companion formats' gates (settings.packs, an array of format names; anything else is ignored).
  select coalesce(array_agg(distinct g), '{}'::text[]) into companion_gates
  from public.project_formats f, unnest(f.approval_gates) g
  where jsonb_typeof(new.settings -> 'packs') = 'array'
    and f.name in (select jsonb_array_elements_text(new.settings -> 'packs'));
  gates := coalesce(gates, '{}'::text[]) || companion_gates;
  if cardinality(gates) = 0 then
    return new;
  end if;
  -- Any gated phase the move leaves (from_rank <= gate < to_rank) needs the approval.
  if exists (
    select 1 from unnest(gates) g
    where (case g when 'development' then 0 when 'pre-production' then 1 when 'production' then 2 else 3 end) >= from_rank
      and (case g when 'development' then 0 when 'pre-production' then 1 when 'production' then 2 else 3 end) < to_rank
  ) and internal.approval_pending(new.id) > 0 then
    raise exception 'The client has not approved this yet' using errcode = '55000';
  end if;
  return new;
end;
$function$;
