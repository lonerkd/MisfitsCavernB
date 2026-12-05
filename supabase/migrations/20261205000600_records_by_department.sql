-- Crew save in their own department's tools (owner decision, 2026-12-05, Project OS plan; BACKLOG 3.38 / 3.63).
-- Until now every confirmed lead or contributor could add, change and remove records in every department's tool
-- (`production_records`, through can_shape_project). Now a contributor writes only the record kinds their crafts'
-- departments own: a sound mixer saves sound reports and reads camera reports. The owner and leads still write every
-- kind, and so do the crafts that run the set (the Production and Direction departments, the '*' rows below). A
-- contributor whose craft was never named keeps writing every kind until the owner names it (nothing to narrow by).
-- A viewer still writes nothing. The money kinds (purchase orders, claims) keep their rule: `budget.write`.
--
-- Which department owns which kind is data, not code (owner decision, 2026-12-05: rules are data admins edit):
-- `production_record_departments`, read by everyone, written by admins only, like `crafts`.

CREATE TABLE public.production_record_departments (
  kind text NOT NULL CONSTRAINT production_record_departments_kind_len CHECK (char_length(btrim(kind)) BETWEEN 1 AND 40),
  department text NOT NULL CONSTRAINT production_record_departments_department_len CHECK (char_length(btrim(department)) BETWEEN 1 AND 40),
  CONSTRAINT production_record_departments_pkey PRIMARY KEY (kind, department)
);
ALTER TABLE public.production_record_departments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "production record departments view" ON public.production_record_departments FOR SELECT TO anon, authenticated
  USING (true);
CREATE POLICY "production record departments admin add" ON public.production_record_departments FOR INSERT TO authenticated
  WITH CHECK (internal.caller_is_admin());
CREATE POLICY "production record departments admin edit" ON public.production_record_departments FOR UPDATE TO authenticated
  USING (internal.caller_is_admin()) WITH CHECK (internal.caller_is_admin());
CREATE POLICY "production record departments admin remove" ON public.production_record_departments FOR DELETE TO authenticated
  USING (internal.caller_is_admin());

-- '*' : every kind ('Other' is the multi-hyphenate, who wears every hat). The departments are the `crafts.department` names.
INSERT INTO public.production_record_departments (kind, department) VALUES
  ('*', 'Production'), ('*', 'Direction'), ('*', 'Other'),
  ('scriptNotes', 'Writing'),
  ('gear', 'Camera'), ('gear', 'Lighting & grip'), ('gear', 'Sound'),
  ('rehearsals', 'Performance'),
  ('scouts', 'Art'), ('scouts', 'Camera'),
  ('cameraReports', 'Camera'),
  ('soundReports', 'Sound'),
  ('vfxShots', 'Editorial & post'),
  ('costumes', 'Wardrobe, hair & makeup'),
  ('makeup', 'Wardrobe, hair & makeup'),
  ('mediaOffloads', 'Camera'), ('mediaOffloads', 'Editorial & post'),
  ('stills', 'Camera'),
  ('extras', 'Performance'),
  ('editorial', 'Editorial & post'),
  ('cues', 'Music'), ('cues', 'Sound'), ('cues', 'Editorial & post'),
  ('spotting', 'Music'), ('spotting', 'Sound'), ('spotting', 'Editorial & post');

-- May the caller write records of this kind on this project? The owner; a confirmed lead of a non-private project; a
-- confirmed contributor of one whose crafts (primary and extra) sit in a department that owns the kind or every kind,
-- or who has no craft named at all. Any confirmed contributor writes `safety`.
-- The kinds below must match `production_records_kind_check`; records-by-department.test.ts checks the owner gets all 23.
CREATE FUNCTION internal.can_write_record(pid uuid, p_kind text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select internal.is_project_creator(pid) or exists (
    select 1
    from public.project_crew pc
    join public.projects p on p.id = pc.project_id
    where pc.project_id = pid
      and pc.user_id = (select auth.uid())
      and coalesce(pc.status, 'confirmed') = 'confirmed'
      and p.visibility <> 'private'
      and (pc.role = 'lead' or (pc.role = 'contributor' and (
        -- No craft named yet: nothing says which department they are in, so they keep writing every kind (as before
        -- this file); the owner narrows them by naming their craft.
        (pc.craft is null and not exists (select 1 from public.project_crew_crafts x where x.project_id = pc.project_id and x.user_id = pc.user_id))
        -- anyone on the crew logs a safety concern, whatever their department (a rule, not a row per department, so a
        -- department an admin adds later is covered)
        or p_kind = 'safety'
        or exists (
        select 1
        from public.crafts c
        join public.production_record_departments d on d.department = c.department and d.kind in (p_kind, '*')
        where c.name = pc.craft
           or c.name in (select x.craft from public.project_crew_crafts x where x.project_id = pc.project_id and x.user_id = pc.user_id)
      ))))
  );
$function$;
REVOKE ALL ON FUNCTION internal.can_write_record(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION internal.can_write_record(uuid, text) TO authenticated, service_role;

-- The record kinds the caller may write on a project, for the interface (a tool shows its Add and edit controls only
-- to people who can save in it). Answers only for the caller; the money kinds follow `budget.write`.
CREATE FUNCTION public.my_record_kinds(pid uuid)
 RETURNS text[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(array_agg(k.kind order by k.kind), '{}')
  from unnest(array[
    'safety','comms','gear','wraps','rehearsals','scouts','directorNotes','risks','cameraReports','soundReports','vfxShots',
    'costumes','permits','scriptNotes','purchaseOrders','mediaOffloads','makeup','stills','extras','editorial','claims',
    'cues','spotting']) as k(kind)
  where internal.can_shape_project(pid)
    and case when k.kind in ('purchaseOrders', 'claims') then internal.has_capability(pid, 'budget.write')
             else internal.can_write_record(pid, k.kind) end;
$function$;
REVOKE ALL ON FUNCTION public.my_record_kinds(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_record_kinds(uuid) TO authenticated;

DROP POLICY "production records add" ON public.production_records;
CREATE POLICY "production records add" ON public.production_records FOR INSERT TO authenticated
  WITH CHECK (internal.can_shape_project(project_id) AND created_by = (SELECT auth.uid())
              AND (CASE WHEN kind IN ('purchaseOrders', 'claims') THEN internal.has_capability(project_id, 'budget.write')
                        ELSE internal.can_write_record(project_id, kind) END));

DROP POLICY "production records edit" ON public.production_records;
CREATE POLICY "production records edit" ON public.production_records FOR UPDATE TO authenticated
  USING (internal.can_shape_project(project_id)
         AND (CASE WHEN kind IN ('purchaseOrders', 'claims') THEN internal.has_capability(project_id, 'budget.write')
                   ELSE internal.can_write_record(project_id, kind) END))
  WITH CHECK (internal.can_shape_project(project_id)
              AND (CASE WHEN kind IN ('purchaseOrders', 'claims') THEN internal.has_capability(project_id, 'budget.write')
                        ELSE internal.can_write_record(project_id, kind) END));

DROP POLICY "production records remove" ON public.production_records;
CREATE POLICY "production records remove" ON public.production_records FOR DELETE TO authenticated
  USING (internal.can_shape_project(project_id)
         AND (CASE WHEN kind IN ('purchaseOrders', 'claims') THEN internal.has_capability(project_id, 'budget.write')
                   ELSE internal.can_write_record(project_id, kind) END));
