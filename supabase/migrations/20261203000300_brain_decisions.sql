-- The project brain's memory (Global Brain layer 2): what each person has decided about a need the brain raised — dismissed,
-- approved or deferred, with an optional reason — so a dismissal survives across sessions and devices, the brain never nags
-- the same person twice about the same need, and it can say why a need is not surfacing (B1's recommend() already takes the
-- dismissed set; until now nothing fed it). One row per person per need per project: the row IS the person's current call,
-- re-deciding upserts it, clearing it (the undo) deletes it.
--
-- The memory is PERSONAL, deliberately unlike breakdown_dismissals (a project fact: an element dismissed for everyone). A
-- need I wave off is my working state, not the project's — the director's "not now" must never hide a need from the crew
-- member who can fix it, and nobody else's dismissals may hide one from me. So every policy keys on the row's own user:
-- a person reads, writes and clears only their own decisions, and only on a project they can open (can_access_project) —
-- an outsider (Riley) can neither plant a decision on a project they cannot see nor read anyone's.
CREATE TABLE public.brain_decisions (
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  need_id text NOT NULL CHECK (char_length(need_id) BETWEEN 1 AND 160),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  decision text NOT NULL CHECK (decision IN ('dismissed', 'approved', 'deferred')),
  reason text CHECK (reason IS NULL OR char_length(reason) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, need_id, user_id)
);
CREATE INDEX brain_decisions_user_idx ON public.brain_decisions (user_id, project_id);
CREATE TRIGGER brain_decisions_touch_updated_at BEFORE UPDATE ON public.brain_decisions
  FOR EACH ROW EXECUTE FUNCTION internal.ad_touch_updated_at();
ALTER TABLE public.brain_decisions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "brain decisions view" ON public.brain_decisions FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY "brain decisions add" ON public.brain_decisions FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND internal.can_access_project(project_id));
CREATE POLICY "brain decisions change" ON public.brain_decisions FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()) AND internal.can_access_project(project_id));
CREATE POLICY "brain decisions remove" ON public.brain_decisions FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));
