-- Permissions redesign, step 7: money, casting, paperwork and hiring (plan §5.1, §6.3).
--   budget_fringes, budget_item_fringes  budget.write alone (the `can_shape_project AND` half was redundant)
--   timesheets_guard                     rates and decisions: budget.write (it asked can_shape_project while the policies
--                                        asked budget.write, so any contributor could set a rate on their own new entry)
--   casting_* submissions                read: casting.read (any member read candidates, photos and notes); write:
--                                        casting.decide (auditions, notes and history were owner-only by accident)
--   character_castings                   read: members (was is_project_member, the same rule without the owner's own row)
--   signing_requests, void_signing       read: paperwork.read; create and void: paperwork.write (any contributor before)
--   jobs for a project, respond_to_application
--                                        crew.hire; a casting call also needs casting.decide (a contributor could cast through
--                                        a job before); and a hire only into a craft whose rights the hirer holds, so hiring
--                                        cannot hand out more than the hirer has.

CREATE FUNCTION pg_temp.drop_policies(t text) RETURNS void LANGUAGE plpgsql AS $$
declare r record;
begin
  for r in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
    execute format('DROP POLICY %I ON public.%I', r.policyname, t);
  end loop;
end $$;

-- ── Money ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
SELECT pg_temp.drop_policies('budget_fringes');
CREATE POLICY "budget_fringes read" ON public.budget_fringes FOR SELECT TO authenticated USING (internal.has_capability(project_id, 'budget.read'));
CREATE POLICY "budget_fringes add" ON public.budget_fringes FOR INSERT TO authenticated
  WITH CHECK (internal.has_capability(project_id, 'budget.write') AND (created_by IS NULL OR created_by = (SELECT auth.uid())));
CREATE POLICY "budget_fringes change" ON public.budget_fringes FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'budget.write'))
  WITH CHECK (internal.has_capability(project_id, 'budget.write') AND (created_by IS NULL OR created_by = (SELECT auth.uid())));
CREATE POLICY "budget_fringes remove" ON public.budget_fringes FOR DELETE TO authenticated USING (internal.has_capability(project_id, 'budget.write'));

SELECT pg_temp.drop_policies('budget_item_fringes');
CREATE POLICY "budget_item_fringes read" ON public.budget_item_fringes FOR SELECT TO authenticated USING (internal.has_capability(project_id, 'budget.read'));
CREATE POLICY "budget_item_fringes add" ON public.budget_item_fringes FOR INSERT TO authenticated WITH CHECK (internal.has_capability(project_id, 'budget.write'));
CREATE POLICY "budget_item_fringes remove" ON public.budget_item_fringes FOR DELETE TO authenticated USING (internal.has_capability(project_id, 'budget.write'));

-- ── Casting ────────────────────────────────────────────────────────────────────────────────────────────────────────────
-- The submissions are read with casting.read; the tables whose writes were already casting.decide keep them.
DROP POLICY "casting_candidates_select" ON public.casting_candidates;
CREATE POLICY "casting_candidates read" ON public.casting_candidates FOR SELECT TO authenticated USING (internal.has_capability(project_id, 'casting.read'));
DROP POLICY "casting_candidate_photos view" ON public.casting_candidate_photos;
CREATE POLICY "casting_candidate_photos read" ON public.casting_candidate_photos FOR SELECT TO authenticated USING (internal.has_capability(project_id, 'casting.read'));
DROP POLICY "casting_audition_days view" ON public.casting_audition_days;
CREATE POLICY "casting_audition_days read" ON public.casting_audition_days FOR SELECT TO authenticated USING (internal.has_capability(project_id, 'casting.read'));
DROP POLICY "casting_audition_slots view" ON public.casting_audition_slots;
CREATE POLICY "casting_audition_slots read" ON public.casting_audition_slots FOR SELECT TO authenticated USING (internal.has_capability(project_id, 'casting.read'));

SELECT pg_temp.drop_policies('casting_auditions');
CREATE POLICY "casting_auditions read" ON public.casting_auditions FOR SELECT TO authenticated USING (internal.has_capability(project_id, 'casting.read'));
CREATE POLICY "casting_auditions add" ON public.casting_auditions FOR INSERT TO authenticated
  WITH CHECK (internal.has_capability(project_id, 'casting.decide') AND (created_by IS NULL OR created_by = (SELECT auth.uid())));
CREATE POLICY "casting_auditions change" ON public.casting_auditions FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'casting.decide')) WITH CHECK (internal.has_capability(project_id, 'casting.decide'));
CREATE POLICY "casting_auditions remove" ON public.casting_auditions FOR DELETE TO authenticated USING (internal.has_capability(project_id, 'casting.decide'));

SELECT pg_temp.drop_policies('casting_notes');
CREATE POLICY "casting_notes read" ON public.casting_notes FOR SELECT TO authenticated USING (internal.has_capability(project_id, 'casting.read'));
CREATE POLICY "casting_notes add" ON public.casting_notes FOR INSERT TO authenticated
  WITH CHECK (internal.has_capability(project_id, 'casting.decide') AND (created_by IS NULL OR created_by = (SELECT auth.uid())));
CREATE POLICY "casting_notes change" ON public.casting_notes FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'casting.decide')) WITH CHECK (internal.has_capability(project_id, 'casting.decide'));
CREATE POLICY "casting_notes remove" ON public.casting_notes FOR DELETE TO authenticated USING (internal.has_capability(project_id, 'casting.decide'));

-- The history is a record: added, never changed.
SELECT pg_temp.drop_policies('casting_history');
CREATE POLICY "casting_history read" ON public.casting_history FOR SELECT TO authenticated USING (internal.has_capability(project_id, 'casting.read'));
CREATE POLICY "casting_history add" ON public.casting_history FOR INSERT TO authenticated
  WITH CHECK (internal.has_capability(project_id, 'casting.decide') AND (actor_id IS NULL OR actor_id = (SELECT auth.uid())));

DROP POLICY "Castings viewable by project creator or crew" ON public.character_castings;
CREATE POLICY "character_castings read" ON public.character_castings FOR SELECT TO authenticated USING (internal.can_access_project(project_id));

-- ── Paperwork ──────────────────────────────────────────────────────────────────────────────────────────────────────────
SELECT pg_temp.drop_policies('signing_requests');
CREATE POLICY "signing_requests read" ON public.signing_requests FOR SELECT TO authenticated
  USING (internal.has_capability(project_id, 'paperwork.read'));
CREATE POLICY "signing_requests add" ON public.signing_requests FOR INSERT TO authenticated
  WITH CHECK (
    internal.has_capability(project_id, 'paperwork.write')
    AND status = 'pending' AND signed_at IS NULL AND signed_name IS NULL AND body_hash IS NULL AND decline_reason IS NULL
    AND created_by = (SELECT auth.uid())
    AND (document_id IS NULL OR EXISTS (SELECT 1 FROM public.project_documents d WHERE d.id = signing_requests.document_id AND d.project_id = signing_requests.project_id))
  );

-- ── Hiring ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
DROP POLICY "Authenticated users create jobs" ON public.jobs;
CREATE POLICY "jobs add" ON public.jobs FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) IS NOT NULL AND created_by = (SELECT auth.uid())
              AND (project_id IS NULL OR internal.has_capability(project_id, 'crew.hire')));

CREATE OR REPLACE FUNCTION internal.timesheets_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
declare
  me uuid := (select auth.uid());
  runs_budget boolean := internal.has_capability(new.project_id, 'budget.write');
begin
  if tg_op = 'UPDATE' and (new.project_id <> old.project_id or new.user_id <> old.user_id) then
    raise exception 'A timesheet stays with its person and project' using errcode = '42501';
  end if;
  if not runs_budget then
    if new.status <> 'submitted' then
      raise exception 'That needs “Run the budget”' using errcode = '42501', hint = 'capability:budget.write';
    end if;
    if tg_op = 'INSERT' then
      new.rate := null;
    else
      new.rate := old.rate;
    end if;
  end if;
  -- New: nobody decides their own hours; only the project owner can.
  if me is not null
     and new.user_id = me
     and new.status <> 'submitted'
     and (tg_op = 'INSERT' or new.status is distinct from old.status)
     and not internal.is_project_creator(new.project_id) then
    raise exception 'Someone else has to approve your hours' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and new.status = old.status and old.status <> 'submitted'
     and (new.hours, new.work_date) is distinct from (old.hours, old.work_date) then
    new.status := 'submitted';
  end if;
  if new.status = 'submitted' then
    new.decided_by := null;
    new.decided_at := null;
  elsif tg_op = 'INSERT' or new.status is distinct from old.status then
    new.decided_by := me;
    new.decided_at := now();
  else
    new.decided_by := old.decided_by;
    new.decided_at := old.decided_at;
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.respond_to_application(p_application uuid, p_status text, p_close boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := (select auth.uid());
  a public.job_applications;
  j public.jobs;
  project_title text;
  joined boolean := false;
  cast_as text;
  title text;
  body text;
  link text;
begin
  if p_status not in ('accepted', 'rejected') then
    raise exception 'Accept or reject' using errcode = '22023';
  end if;
  select * into a from public.job_applications where id = p_application for update;
  if found then
    select * into j from public.jobs where id = a.job_id for update;
  end if;
  if not found or j.created_by is distinct from me then
    raise exception 'Application not found' using errcode = 'P0002';
  end if;

  -- Block duplicate finalisations: an accepted application is always final;
  -- a declined one can be overridden (accepted after all), but not declined twice.
  if a.status = 'accepted' then
    raise exception 'Already accepted' using errcode = 'P0003';
  elsif a.status = 'rejected' and p_status = 'rejected' then
    raise exception 'Already declined' using errcode = 'P0003';
  end if;

  update public.job_applications set status = p_status where id = a.id;

  if p_status = 'accepted' and j.project_id is not null then
    perform internal.require_capability(j.project_id, 'crew.hire');
    if j.character_name is not null then
      perform internal.require_capability(j.project_id, 'casting.decide');
    end if;
    -- Hiring cannot hand out more than the hirer holds: every right of the job's craft must be the hirer's own.
    if exists (select 1 from public.craft_capabilities cc
                where cc.craft = j.role and not internal.has_capability(j.project_id, cc.capability)) then
      raise exception 'Only the project owner can hire someone as %', j.role using errcode = '42501';
    end if;
    insert into public.project_crew (project_id, user_id, role, craft, status, invited_by)
    values (j.project_id, a.applicant_id, 'contributor', j.role, 'confirmed', me)
    on conflict (project_id, user_id) do update
      set craft = coalesce(public.project_crew.craft, excluded.craft),
          status = 'confirmed'
    returning (xmax = 0) into joined;
    if j.character_name is not null then
      insert into public.character_castings (project_id, character_name, crew_user_id, created_by)
      values (j.project_id, upper(j.character_name), a.applicant_id, me)
      on conflict (project_id, character_name) do update set crew_user_id = excluded.crew_user_id, created_by = excluded.created_by;
      cast_as := j.character_name;
    end if;
  end if;

  -- Close the posting only if it is still open; a concurrent accept may have
  -- already closed it (the FOR UPDATE above serialises the two transactions).
  if p_close then
    update public.jobs set status = 'closed', updated_at = now() where id = j.id and status <> 'closed';
    if not found then
      raise exception 'The posting was just filled' using errcode = 'P0004';
    end if;
  end if;

  select p.title into project_title from public.projects p where p.id = j.project_id;
  link := '/jobs/' || j.id;
  if p_status = 'accepted' then
    title := format('You''re in · %s', j.title);
    body := 'Your application was accepted.';
    if project_title is not null then
      body := format('You''re on the crew of %s as %s.', project_title, j.role);
      link := '/projects/' || j.project_id;
    end if;
    if cast_as is not null then
      body := format('You''re cast as %s in %s.', cast_as, project_title);
    end if;
  else
    title := format('Update · %s', j.title);
    body := 'Your application was not selected this time.';
  end if;
  insert into public.notifications (user_id, type, title, body, link, created_by)
  values (a.applicant_id, 'application', left(title, 200), body, link, me);

  return jsonb_build_object('status', p_status, 'joined_crew', coalesce(joined, false), 'cast_as', cast_as, 'closed', p_close);
end;
$function$;

CREATE OR REPLACE FUNCTION public.void_signing(p_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r public.signing_requests;
begin
  select * into r from public.signing_requests where id = p_id for update;
  if r.id is null or not internal.has_capability(r.project_id, 'paperwork.write') then return false; end if;
  if r.status <> 'pending' then return false; end if;
  update public.signing_requests set status = 'void' where id = r.id;
  return true;
end;
$function$;

-- The helpers above are for this file only (one session runs every migration).
DROP FUNCTION pg_temp.drop_policies(text);

-- The script reader's priors need the names of the characters being cast, not the submissions: everyone who can open the
-- project gets the names (the people who sync the scene index must read the script the same way, whatever their role).
CREATE FUNCTION public.casting_character_names(p_project uuid)
 RETURNS TABLE(id uuid, character_name text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select c.id, c.character_name
    from public.casting_candidates c
   where c.project_id = p_project and internal.can_access_project(p_project)
   order by c.id;
$function$;
REVOKE ALL ON FUNCTION public.casting_character_names(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.casting_character_names(uuid) TO authenticated, service_role;
