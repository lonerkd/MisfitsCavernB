-- Money: approved labour counts toward the over-budget alert (BACKLOG 4.6).
--
-- The alert counted `expenses` only, so a project that paid its crew past the plan through timesheets never heard about it, while the
-- cash flow in Money already showed that labour. Spend now also includes approved timesheet hours that carry a rate (hours x rate):
-- the same figure the cash flow calls approved labour. Submitted hours are not counted (they are not money until someone approves
-- them) and approved hours with no rate are not counted (there is no amount to add).
--
-- Three changes, nothing dropped and no data rewritten:
--   1. internal.budget_check_over adds the labour to the spend (same body as 20261127000200 otherwise, same re-arm and failure rules);
--   2. a row trigger on timesheets runs the existing internal.budget_over_trigger, so approving, re-rating or deleting hours re-checks;
--   3. public.projects_over_budget (the owner's Today read) adds the same labour, so Today and the notification agree. It stays
--      SECURITY INVOKER: a person who cannot read a project's timesheets gets only what row-level security lets them count.

CREATE OR REPLACE FUNCTION internal.budget_check_over(p_project uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  planned numeric;
  spent numeric;
  titled text;
begin
  -- A project being deleted cascades its lines and spend through here; there is nothing left to alert about.
  if not exists (select 1 from public.projects p where p.id = p_project) then return; end if;
  select coalesce(sum(b.amount + b.fringe_amount), 0) into planned from public.budget_items b where b.project_id = p_project;
  select coalesce((select sum(e.amount) from public.expenses e where e.project_id = p_project), 0)
       + coalesce((select sum(round(t.hours * t.rate, 2)) from public.timesheets t
                    where t.project_id = p_project and t.status = 'approved' and t.rate is not null), 0)
    into spent;
  insert into public.budget_alerts (project_id) values (p_project) on conflict (project_id) do nothing;

  if planned > 0 and spent > planned then
    -- Atomic: only the statement that flips armed -> alerted sees a row back, so two racing writes notify once.
    update public.budget_alerts set alerted = true, alerted_at = now() where project_id = p_project and not alerted;
    if not found then return; end if;
    select p.title into titled from public.projects p where p.id = p_project;
    begin
    insert into public.notifications (user_id, type, title, body, link, created_by)
    select distinct r.uid, 'budget',
           'Over budget: ' || left(coalesce(titled, 'a project'), 120),
           'Committed and paid spend, with approved labour, has passed the planned budget. Open Money for the figures.',
           '/studio?project=' || p_project::text || '&tab=production&view=money',
           null::uuid
    from (
      select p.creator_id as uid from public.projects p where p.id = p_project and p.creator_id is not null
      union
      -- Everyone who holds budget.write: the same rule as internal.has_capability, for each crew member rather than the caller.
      select pc.user_id
      from public.project_crew pc
      join public.projects p on p.id = pc.project_id
      join public.capabilities k on k.key = 'budget.write'
      where pc.project_id = p_project
        and pc.user_id is not null
        and coalesce(pc.status, 'confirmed') = 'confirmed'
        and p.visibility <> 'private'
        and (not k.edits or pc.role in ('lead', 'contributor'))
        and coalesce(
              (select o.granted from public.crew_capability_overrides o
                where o.project_id = pc.project_id and o.user_id = pc.user_id and o.capability = 'budget.write'),
              exists (
                select 1 from public.craft_capabilities cc
                where cc.capability = 'budget.write'
                  and (cc.craft = pc.craft
                       or cc.craft in (select x.craft from public.project_crew_crafts x
                                        where x.project_id = pc.project_id and x.user_id = pc.user_id))
              )
            )
    ) r;
    exception when others then
      -- An alert must never block the money write that caused it. But it must not be lost either: the flag was set above, so
      -- put it back, and the next money write tries the notification again instead of staying silent until spend drops.
      update public.budget_alerts set alerted = false, alerted_at = null where project_id = p_project;
    end;
  else
    -- Back at or under the plan (or no plan): re-arm, so the next crossing notifies again.
    update public.budget_alerts set alerted = false, alerted_at = null where project_id = p_project and alerted;
  end if;
end;
$function$;
REVOKE ALL ON FUNCTION internal.budget_check_over(uuid) FROM PUBLIC, anon, authenticated;

CREATE TRIGGER timesheets_budget_over AFTER INSERT OR DELETE ON public.timesheets
  FOR EACH ROW EXECUTE FUNCTION internal.budget_over_trigger();
CREATE TRIGGER timesheets_budget_over_upd AFTER UPDATE OF hours, rate, status, project_id ON public.timesheets
  FOR EACH ROW EXECUTE FUNCTION internal.budget_over_trigger();

CREATE OR REPLACE FUNCTION public.projects_over_budget(p_projects uuid[])
 RETURNS SETOF uuid
 LANGUAGE sql
 STABLE
 SECURITY INVOKER
 SET search_path TO ''
AS $function$
  select p.id
  from unnest(p_projects) as p(id)
  cross join lateral (
    select coalesce(sum(round(coalesce(b.amount, 0) * 100) + round(coalesce(b.fringe_amount, 0) * 100)), 0) as planned
    from public.budget_items b where b.project_id = p.id
  ) plan
  cross join lateral (
    select coalesce((select sum(round(coalesce(e.amount, 0) * 100)) from public.expenses e where e.project_id = p.id), 0)
         + coalesce((select sum(round(round(t.hours * t.rate, 2) * 100)) from public.timesheets t
                      where t.project_id = p.id and t.status = 'approved' and t.rate is not null), 0) as spent
  ) spend
  where plan.planned > 0 and spend.spent > plan.planned;
$function$;
