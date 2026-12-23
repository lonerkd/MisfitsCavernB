-- Which of these projects have spent past the plan, answered by the database (BACKLOG 3.62).
-- Your day's over-budget alert read every budget line and every expense of each owned project into the browser, on every load,
-- to add them up. This adds them up where they live and returns only the project ids that are over.
--
-- The rule is the alert's own (`internal.budget_check_over`, mirrored by `isOverBudget` in lib/today/owner.ts): the plan is every
-- line plus its fringe and counts only above zero; spend is every expense, committed or paid; over means strictly more; cents, so
-- sums of decimals that meet the plan exactly do not read as over it.
--
-- SECURITY INVOKER: row-level security decides which lines and expenses the caller counts, so a person who cannot read a project's
-- budget gets nothing for it (never "over" from rows they cannot see), exactly as the client-side reads behaved.

CREATE FUNCTION public.projects_over_budget(p_projects uuid[])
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
    select coalesce(sum(round(coalesce(e.amount, 0) * 100)), 0) as spent
    from public.expenses e where e.project_id = p.id
  ) spend
  where plan.planned > 0 and spend.spent > plan.planned;
$function$;

REVOKE ALL ON FUNCTION public.projects_over_budget(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.projects_over_budget(uuid[]) TO authenticated;
