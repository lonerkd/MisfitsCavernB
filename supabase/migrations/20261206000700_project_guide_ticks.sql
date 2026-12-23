-- Project-level guide ticks (BACKLOG 3.57). The Guide's manual ticks ("I did this one") were one person's own
-- (guide_progress.done), so a project's progress read differently to every person who opened it. A tick is now a fact about the
-- project, shared by everyone who can open it:
--
--   project_guide_ticks  one row per (project, step): who ticked it and when. Read by anyone who can open the project
--                        (internal.can_access_project); ticked and unticked only by those who shape it (owner, and confirmed
--                        leads and contributors: internal.can_shape_project); nobody edits a row (untick deletes it).
--
-- The ticks people already made are carried over (each step ticked by anyone on a project becomes one shared tick, credited to the
-- person who made it). guide_progress.done is left in place and no longer read or written (dropping it is a later, separate step);
-- workflow and hidden stay per person. No SECURITY DEFINER function. Apply from this file exactly as written.

CREATE TABLE public.project_guide_ticks (
  project_id uuid NOT NULL,
  step_key text NOT NULL,
  ticked_by uuid,
  ticked_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT project_guide_ticks_pkey PRIMARY KEY (project_id, step_key),
  CONSTRAINT project_guide_ticks_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE CASCADE,
  CONSTRAINT project_guide_ticks_ticked_by_fkey FOREIGN KEY (ticked_by) REFERENCES public.profiles(id) ON DELETE SET NULL,
  CONSTRAINT project_guide_ticks_step_key_check CHECK (step_key ~ '^[A-Za-z0-9_.:-]{1,80}$')
);
CREATE INDEX project_guide_ticks_ticked_by_idx ON public.project_guide_ticks USING btree (ticked_by);
ALTER TABLE public.project_guide_ticks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "project_guide_ticks read" ON public.project_guide_ticks FOR SELECT TO authenticated
  USING (internal.can_access_project(project_id));
CREATE POLICY "project_guide_ticks tick" ON public.project_guide_ticks FOR INSERT TO authenticated
  WITH CHECK (internal.can_shape_project(project_id) AND ticked_by = (SELECT auth.uid()));
CREATE POLICY "project_guide_ticks untick" ON public.project_guide_ticks FOR DELETE TO authenticated
  USING (internal.can_shape_project(project_id));
GRANT SELECT, INSERT, DELETE ON public.project_guide_ticks TO authenticated;
REVOKE ALL ON public.project_guide_ticks FROM anon;

-- The ticks already made, once per step (the earliest one's person and time).
INSERT INTO public.project_guide_ticks (project_id, step_key, ticked_by, ticked_at)
SELECT DISTINCT ON (gp.project_id, s.step) gp.project_id, s.step, gp.user_id, gp.updated_at
FROM public.guide_progress gp
CROSS JOIN LATERAL unnest(gp.done) AS s(step)
WHERE s.step ~ '^[A-Za-z0-9_.:-]{1,80}$'
ORDER BY gp.project_id, s.step, gp.updated_at
ON CONFLICT DO NOTHING;
