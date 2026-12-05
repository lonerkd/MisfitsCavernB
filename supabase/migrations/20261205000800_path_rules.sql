-- The Path's rules, edited by admins (Project OS slice 2, BACKLOG 3.63).
-- The milestones, the Guide's steps and the brain's needs ship with the app as rules (lib/os/rules). An admin changes one
-- here, without a deploy: the words, who usually does it, when it counts as done, or switches it off. A row is only what
-- differs from the shipped rule (`patch`); deleting the row puts the shipped rule back. The app checks a patch before it is
-- saved and again when it is read, and a patch it cannot read is ignored, never shown half-broken.
--
-- Everyone signed in reads the rows (the rules are not private and every project's Guide needs them); only an admin writes.
-- The rows ride in `project_state`, so a page that already asks for a project's state gets the rules in the same answer.

CREATE TABLE public.path_rules (
  key text PRIMARY KEY CONSTRAINT path_rules_key_check CHECK (key ~ '^(milestone|need|step):[a-z0-9][a-z0-9._-]{0,60}$'),
  patch jsonb NOT NULL DEFAULT '{}'::jsonb
    CONSTRAINT path_rules_patch_check CHECK (jsonb_typeof(patch) = 'object' AND pg_column_size(patch) <= 8000),
  off boolean NOT NULL DEFAULT false,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX path_rules_updated_by_idx ON public.path_rules (updated_by);
CREATE TRIGGER path_rules_touch_updated_at BEFORE UPDATE ON public.path_rules
  FOR EACH ROW EXECUTE FUNCTION internal.ad_touch_updated_at();
ALTER TABLE public.path_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "path rules view" ON public.path_rules FOR SELECT TO authenticated USING (true);
CREATE POLICY "path rules add" ON public.path_rules FOR INSERT TO authenticated
  WITH CHECK (internal.caller_is_admin() AND updated_by = (SELECT auth.uid()));
CREATE POLICY "path rules edit" ON public.path_rules FOR UPDATE TO authenticated
  USING (internal.caller_is_admin()) WITH CHECK (internal.caller_is_admin() AND updated_by = (SELECT auth.uid()));
CREATE POLICY "path rules remove" ON public.path_rules FOR DELETE TO authenticated
  USING (internal.caller_is_admin());

-- project_state (20261205000700) gains `rules`: the admin's edits, in the same round trip.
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
      'scenes', (select count(*) from public.scenes s where s.project_id = p_project and s.removed_at is null),
      'characters', (select count(*) from public.characters c where c.project_id = p_project),
      'locations', (select count(*) from public.project_locations l where l.project_id = p_project),
      'shoot_days', (select count(*) from public.shoot_days d where d.project_id = p_project),
      'shots', (select count(*) from public.shots h where h.project_id = p_project),
      'elements', (select count(*) from public.breakdown_elements e where e.project_id = p_project)),
    'rules', coalesce((select jsonb_agg(jsonb_build_object('key', r.key, 'patch', r.patch, 'off', r.off) order by r.key) from public.path_rules r), '[]'::jsonb)
  ) end
  from progress;
$function$;
