-- Paperwork and money join project_state (BACKLOG 3.63 slice 1, next step).
-- The brain's read still fetches the project's documents, signing requests, budget lines, expenses and timesheets as whole row sets
-- and the Guide and hub panels count some of them again. These are the aggregates those surfaces actually need, in the one answer:
-- `paperwork` (documents, signing requests by status) and `money` (budget lines and their planned and actual totals, expenses and
-- what was paid, timesheets and their hours, whether the owner approved the budget). Additive: `project_state` is exactly as
-- 20261228000100 defined it with two more keys; SECURITY INVOKER as before, so row-level security still decides what each person
-- counts, and the same grants stay (create or replace keeps them). A client that does not find the keys falls back to its own reads.

CREATE OR REPLACE FUNCTION public.project_state(p_project uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SECURITY INVOKER
 SET search_path TO ''
AS $function$
  with progress as (select public.project_progress(p_project) as v)
  select case when progress.v is null then null else jsonb_build_object(
    'signals', progress.v,
    'context', public.project_context(p_project),
    'answers', coalesce((select jsonb_object_agg(b.question, b.value) from public.project_brief b where b.project_id = p_project), '{}'::jsonb),
    'graph', jsonb_build_object(
      'scenes', (select count(*) from public.scenes s where s.project_id = p_project and s.removed_at is null and not s.omitted),
      'characters', (select count(*) from public.characters c where c.project_id = p_project),
      'locations', (select count(*) from public.project_locations l where l.project_id = p_project),
      'shoot_days', (select count(*) from public.shoot_days d where d.project_id = p_project),
      'shots', (select count(*) from public.shots h where h.project_id = p_project),
      'elements', (select count(*) from public.breakdown_elements e where e.project_id = p_project),
      'items', (select count(*) from public.project_items i where i.project_id = p_project)),
    'rules', coalesce((select jsonb_agg(jsonb_build_object('key', r.key, 'patch', r.patch, 'off', r.off) order by r.key) from public.path_rules r), '[]'::jsonb),
    'development', jsonb_build_object(
      'boards', (select count(*) from public.mood_boards mb where mb.project_id = p_project),
      'world_entries', coalesce((select
          case when jsonb_typeof(w.locations) = 'array' then jsonb_array_length(w.locations) else 0 end
        + case when jsonb_typeof(w.lore) = 'array' then jsonb_array_length(w.lore) else 0 end
        + case when jsonb_typeof(w.rules) = 'array' then jsonb_array_length(w.rules) else 0 end
        + case when jsonb_typeof(w.timeline) = 'array' then jsonb_array_length(w.timeline) else 0 end
        from public.worlds w where w.project_id = p_project limit 1), 0),
      'pitch_boards', (select count(distinct pb.portfolio_project_id) from public.portfolio_blocks pb
                        where pb.portfolio_project_id in (select pp.id from public.portfolio_projects pp where pp.source_project_id = p_project)),
      'job_posts_open', (select count(*) from public.jobs j where j.project_id = p_project and j.status = 'open'),
      'casting_candidates', (select count(*) from public.casting_candidates cc where cc.project_id = p_project),
      'campaigns_live', (select count(*) from public.campaigns ca where ca.project_id = p_project and ca.status = 'live'),
      'campaigns_dated', (select count(*) from public.campaigns ca where ca.project_id = p_project and ca.start_date is not null)),
    'paperwork', jsonb_build_object(
      'documents', (select count(*) from public.project_documents d where d.project_id = p_project),
      'signing_total', (select count(*) from public.signing_requests sr where sr.project_id = p_project),
      'signing_pending', (select count(*) from public.signing_requests sr where sr.project_id = p_project and sr.status = 'pending'),
      'signing_signed', (select count(*) from public.signing_requests sr where sr.project_id = p_project and sr.status = 'signed')),
    'money', jsonb_build_object(
      'budget_lines', (select count(*) from public.budget_items bi where bi.project_id = p_project),
      'budget_planned', coalesce((select sum(bi.amount) from public.budget_items bi where bi.project_id = p_project), 0),
      'budget_actual', coalesce((select sum(bi.actual_cost) from public.budget_items bi where bi.project_id = p_project), 0),
      'budget_approved', (select p.budget_approved_at is not null from public.projects p where p.id = p_project),
      'expenses', (select count(*) from public.expenses e where e.project_id = p_project),
      'expenses_total', coalesce((select sum(e.amount) from public.expenses e where e.project_id = p_project), 0),
      'expenses_paid', coalesce((select sum(e.amount) from public.expenses e where e.project_id = p_project and e.paid_at is not null), 0),
      'timesheets', (select count(*) from public.timesheets t where t.project_id = p_project),
      'timesheet_hours', coalesce((select sum(t.hours) from public.timesheets t where t.project_id = p_project), 0))
  ) end
  from progress;
$function$;
