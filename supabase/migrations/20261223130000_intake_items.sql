-- Intake, stored (BACKLOG 3.87): a pasted link or a jotted note, kept once per person per project. `key` is what
-- lib/intake/keys.ts computes (ik1:url: / ik1:note: and a SHA-256); it does not hash in who or where, so the unique
-- constraint below is what scopes it. `raw` is what was typed, verbatim. Kind and the compared form come from the key and
-- raw, so neither is stored.
--
-- A person's intake is their own, like brain_decisions: crew on the same project do not see it, and reading, adding and
-- removing all need the project to be one they can still open. There is no UPDATE policy: an item is added or removed.
CREATE TABLE public.intake_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  key text NOT NULL CHECK (key ~ '^ik1:(url|note):[0-9a-f]{64}$'),
  raw text NOT NULL CHECK (char_length(raw) BETWEEN 1 AND 20000),
  flags text[] NOT NULL DEFAULT '{}' CHECK (flags <@ ARRAY['malformed_url']),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT intake_items_once UNIQUE (user_id, project_id, key)
);
CREATE INDEX intake_items_project_idx ON public.intake_items (project_id);
ALTER TABLE public.intake_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "intake view" ON public.intake_items FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) AND internal.can_access_project(project_id));
CREATE POLICY "intake add" ON public.intake_items FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND internal.can_access_project(project_id));
CREATE POLICY "intake remove" ON public.intake_items FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()) AND internal.can_access_project(project_id));
