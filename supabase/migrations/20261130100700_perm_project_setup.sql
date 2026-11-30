-- Permissions redesign, step 8: setting the project up, the shared graph, and the end of `can_shape_project` (plan §4, §5).
--   projects                 the owner, or project.setup for the project's description, look, dates, format, phase and
--                            settings; the top-line budget needs budget.write and festival submissions release.write. Owner
--                            only, by decision: visibility, the share token, archiving, sample flag, case-study consent,
--                            budget approval (a guard, since a policy cannot tell columns apart).
--   patch_project_settings   per key: the schedule's keys (day length, catering) need schedule.write, the rest project.setup
--   advance_phase            project.setup
--   project_brief            project.setup
--   brand_rules, ad_references  members read (any member could not before: only "shapers"); project.setup writes (owner-only
--                            before, by accident)
--   production_records       through `production_record_kinds`: each kind's write capability, and its read capability if any
--   links                    add your own with project.contribute; remove your own, or any with project.setup
--   entities                 members read every kind (the brand-rule and note special cases are gone)
--   activity_feed            a row may name a capability as its audience (paperwork's rows: paperwork.read); the old
--                            'shapers' audience was only ever paperwork, so those rows say so now
--   channels (project)       starting one needs project.comment
--   credit_requests, projects read   `is_project_member` becomes `can_access_project`
-- Then `internal.can_shape_project` and `internal.is_project_member` are dropped: nothing may ask them again.

CREATE FUNCTION pg_temp.drop_policies(t text) RETURNS void LANGUAGE plpgsql AS $$
declare r record;
begin
  for r in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
    execute format('DROP POLICY %I ON public.%I', r.policyname, t);
  end loop;
end $$;

-- ── The project row ────────────────────────────────────────────────────────────────────────────────────────────────────
DROP POLICY "Project members can view" ON public.projects;
-- The creator test is written out so a new row reads back in the same statement (insert … returning), before the helper's
-- snapshot can see it.
CREATE POLICY "projects read" ON public.projects FOR SELECT TO authenticated
  USING (creator_id = (SELECT auth.uid()) OR internal.can_access_project(id));
DROP POLICY "Creators update projects" ON public.projects;
CREATE POLICY "projects change" ON public.projects FOR UPDATE TO authenticated
  USING (internal.has_capability(id, 'project.setup') OR internal.has_capability(id, 'release.write') OR internal.has_capability(id, 'budget.write'))
  WITH CHECK (internal.has_capability(id, 'project.setup') OR internal.has_capability(id, 'release.write') OR internal.has_capability(id, 'budget.write'));


-- A settings patch: each key's area decides. (Definer, so it writes past the column guard once it has checked the keys.)
CREATE OR REPLACE FUNCTION public.patch_project_settings(p_project_id uuid, p_patch jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_settings jsonb;
  v_key text;
begin
  -- Who may touch this project at all comes first, unconditionally: the per-key checks below run only for keys that exist.
  if not internal.can_access_project(p_project_id) then
    raise exception 'Project not found' using errcode = 'P0002';
  end if;
  if jsonb_typeof(p_patch) is distinct from 'object' or p_patch = '{}'::jsonb then
    raise exception 'A settings patch is an object with at least one key' using errcode = '22023';
  end if;
  for v_key in select jsonb_object_keys(p_patch) loop
    perform internal.require_capability(p_project_id,
      case when v_key in ('dayLengthEighths', 'catering') then 'schedule.write' else 'project.setup' end);
  end loop;
  perform set_config('mc.settings_patch', 'on', true);
  update public.projects
     set settings = coalesce(settings, '{}'::jsonb) || p_patch
   where id = p_project_id
  returning settings into v_settings;
  perform set_config('mc.settings_patch', 'off', true);
  if v_settings is null then
    raise exception 'Project not found' using errcode = 'P0002';
  end if;
  return v_settings;
end;
$function$;

-- Which capability each changed column needs (the owner holds them all and skips the owner-only list). A settings patch
-- that patch_project_settings has already checked key by key goes through.
CREATE FUNCTION internal.projects_column_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if (select auth.uid()) is null or internal.is_project_creator(old.id) then
    return new;
  end if;
  if (new.creator_id, new.visibility, new.share_token, new.archived_at, new.is_sample, new.case_study_ok, new.budget_approved_at, new.created_at)
     is distinct from
     (old.creator_id, old.visibility, old.share_token, old.archived_at, old.is_sample, old.case_study_ok, old.budget_approved_at, old.created_at) then
    raise exception 'Only the project owner can change this' using errcode = '42501';
  end if;
  if new.festival_submissions is distinct from old.festival_submissions then
    perform internal.require_capability(old.id, 'release.write');
  end if;
  if new.budget is distinct from old.budget then
    perform internal.require_capability(old.id, 'budget.write');
  end if;
  if new.settings is distinct from old.settings and current_setting('mc.settings_patch', true) is distinct from 'on' then
    perform internal.require_capability(old.id, 'project.setup');
  end if;
  if (new.title, new.description, new.project_type, new.accent_color, new.logo_url, new.start_date, new.end_date, new.status)
     is distinct from
     (old.title, old.description, old.project_type, old.accent_color, old.logo_url, old.start_date, old.end_date, old.status) then
    perform internal.require_capability(old.id, 'project.setup');
  end if;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.projects_column_guard() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER projects_column_guard BEFORE UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION internal.projects_column_guard();

-- ── The brief, the brand kit, client references ────────────────────────────────────────────────────────────────────────
SELECT pg_temp.drop_policies('project_brief');
CREATE POLICY "project_brief read" ON public.project_brief FOR SELECT TO authenticated USING (internal.can_access_project(project_id));
CREATE POLICY "project_brief add" ON public.project_brief FOR INSERT TO authenticated WITH CHECK (internal.has_capability(project_id, 'project.setup'));
CREATE POLICY "project_brief change" ON public.project_brief FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'project.setup')) WITH CHECK (internal.has_capability(project_id, 'project.setup'));
CREATE POLICY "project_brief remove" ON public.project_brief FOR DELETE TO authenticated USING (internal.has_capability(project_id, 'project.setup'));

SELECT pg_temp.drop_policies('brand_rules');
CREATE POLICY "brand_rules read" ON public.brand_rules FOR SELECT TO authenticated USING (internal.can_access_project(project_id));
CREATE POLICY "brand_rules add" ON public.brand_rules FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'project.setup'));
CREATE POLICY "brand_rules change" ON public.brand_rules FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'project.setup')) WITH CHECK (internal.has_capability(project_id, 'project.setup'));
CREATE POLICY "brand_rules remove" ON public.brand_rules FOR DELETE TO authenticated USING (internal.has_capability(project_id, 'project.setup'));

SELECT pg_temp.drop_policies('ad_references');
CREATE POLICY "ad_references read" ON public.ad_references FOR SELECT TO authenticated USING (internal.can_access_project(project_id));
CREATE POLICY "ad_references add" ON public.ad_references FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'project.setup'));
CREATE POLICY "ad_references change" ON public.ad_references FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'project.setup')) WITH CHECK (internal.has_capability(project_id, 'project.setup'));
CREATE POLICY "ad_references remove" ON public.ad_references FOR DELETE TO authenticated
  USING (status = 'draft' AND internal.has_capability(project_id, 'project.setup'));

-- ── Department records, through their kind ─────────────────────────────────────────────────────────────────────────────
CREATE FUNCTION internal.record_capability(p_kind text, p_write boolean)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select case when p_write then k.write_capability else k.read_capability end
    from public.production_record_kinds k where k.kind = p_kind;
$function$;
REVOKE ALL ON FUNCTION internal.record_capability(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION internal.record_capability(text, boolean) TO authenticated, service_role;

SELECT pg_temp.drop_policies('production_records');
CREATE POLICY "production_records read" ON public.production_records FOR SELECT TO authenticated
  USING (internal.can_access_project(project_id)
         AND (internal.record_capability(kind, false) IS NULL OR internal.has_capability(project_id, internal.record_capability(kind, false))));
CREATE POLICY "production_records add" ON public.production_records FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, internal.record_capability(kind, true)));
CREATE POLICY "production_records change" ON public.production_records FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, internal.record_capability(kind, true)))
  WITH CHECK (internal.has_capability(project_id, internal.record_capability(kind, true)));
CREATE POLICY "production_records remove" ON public.production_records FOR DELETE TO authenticated
  USING (internal.has_capability(project_id, internal.record_capability(kind, true)));

-- ── Phases ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
-- (advance_phase is rewritten below from its latest body, with project.setup instead of the owner check.)

-- ── The graph: links and entities ──────────────────────────────────────────────────────────────────────────────────────
SELECT pg_temp.drop_policies('links');
CREATE POLICY "links read" ON public.links FOR SELECT TO authenticated USING (internal.can_access_project(project_id));
CREATE POLICY "links add" ON public.links FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'project.contribute'));
CREATE POLICY "links remove" ON public.links FOR DELETE TO authenticated
  USING (created_by = (SELECT auth.uid()) OR internal.has_capability(project_id, 'project.setup'));

SELECT pg_temp.drop_policies('entities');
CREATE POLICY "entities read" ON public.entities FOR SELECT TO authenticated USING (internal.can_access_project(project_id));

-- ── Activity: an audience is a capability ──────────────────────────────────────────────────────────────────────────────
UPDATE public.activity_feed SET metadata = jsonb_set(metadata, '{audience}', '"paperwork.read"') WHERE metadata ->> 'audience' = 'shapers';
SELECT pg_temp.drop_policies('activity_feed');
CREATE POLICY "activity_feed read" ON public.activity_feed FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid())
         OR CASE WHEN metadata ->> 'audience' IS NULL THEN internal.can_access_project(internal.activity_project_id(metadata))
                 ELSE internal.has_capability(internal.activity_project_id(metadata), metadata ->> 'audience') END);
CREATE POLICY "activity_feed add" ON public.activity_feed FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid())
              AND (internal.activity_project_id(metadata) IS NULL OR internal.can_access_project(internal.activity_project_id(metadata)))
              AND (metadata ->> 'audience' IS NULL OR internal.has_capability(internal.activity_project_id(metadata), metadata ->> 'audience')));

-- ── Project channels, credit requests ──────────────────────────────────────────────────────────────────────────────────
DROP POLICY "channels create" ON public.channels;
CREATE POLICY "channels create" ON public.channels FOR INSERT TO authenticated
  WITH CHECK ((project_id IS NOT NULL AND internal.has_capability(project_id, 'project.comment'))
              OR (project_id IS NULL AND internal.caller_is_admin()));

DROP POLICY "credit requests ask" ON public.credit_requests;
CREATE POLICY "credit requests ask" ON public.credit_requests FOR INSERT TO authenticated
  WITH CHECK (requester_id = (SELECT auth.uid()) AND status = 'pending' AND decided_at IS NULL
              AND internal.takes_credit_requests(project_id)
              AND NOT internal.can_access_project(project_id));

CREATE OR REPLACE FUNCTION public.advance_phase(p_project uuid, p_to text, p_default text DEFAULT 'carry', p_exceptions jsonb DEFAULT '[]'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  from_status text;
  ids uuid[];
  archived_n integer := 0;
  carried_n integer;
begin
  perform internal.require_capability(p_project, 'project.setup');
  if p_to is null or p_to not in ('concept', 'pre-production', 'production', 'post-production', 'completed') then
    raise exception 'Unknown phase' using errcode = '22023';
  end if;
  if p_default is null or p_default not in ('carry', 'archive') then
    raise exception 'The default must be carry or archive' using errcode = '22023';
  end if;
  if jsonb_typeof(coalesce(p_exceptions, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_exceptions, '[]'::jsonb)) > 1000 then
    raise exception 'Exceptions must be a list of at most 1000 ids' using errcode = '22023';
  end if;
  ids := array(select jsonb_array_elements_text(coalesce(p_exceptions, '[]'::jsonb))::uuid);

  -- One gate at a time per project: the second reads the first's result.
  select status into from_status from public.projects where id = p_project for update;
  -- Archiving here is the gate's decision (project.setup, checked above), not a curator's: the lifecycle guard lets it through.
  perform set_config('mc.phase_gate', 'on', true);

  if p_default = 'archive' then
    update public.media set lifecycle = 'archived'
     where project_id = p_project and lifecycle = 'working' and not (id = any (ids));
  else
    update public.media set lifecycle = 'archived'
     where project_id = p_project and lifecycle = 'working' and id = any (ids);
  end if;
  get diagnostics archived_n = row_count;
  perform set_config('mc.phase_gate', 'off', true);
  select count(*) into carried_n from public.media where project_id = p_project and lifecycle = 'working';

  update public.projects set status = p_to where id = p_project;
  insert into public.phase_gates (project_id, from_status, to_status, carried, archived)
  values (p_project, coalesce(from_status, ''), p_to, carried_n, archived_n);
  return jsonb_build_object('archived', archived_n, 'carried', carried_n);
end;
$function$;

-- ── Nothing may ask the old questions again ────────────────────────────────────────────────────────────────────────────
DROP FUNCTION internal.can_shape_project(uuid);
DROP FUNCTION internal.is_project_member(uuid);

-- The helpers above are for this file only (one session runs every migration).
DROP FUNCTION pg_temp.drop_policies(text);
