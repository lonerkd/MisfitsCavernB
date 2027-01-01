-- BACKLOG 3.79 part 2: the two links the shared core still held as text or not at all.
--
-- (1) Contract lines (owner decision 2027-01-01: "a small per-project table (line -> account number) with the chart's own
--     default for unmapped lines"). A contract is a Paperwork document with no amount or budget line, so nothing mapped it to
--     the budget. Each line of a contract names what it pays for and its amount, links the budget line it draws on, and may
--     name an account number of its own; with none, the app files it under its budget line's account (lib/industry/accounts.ts).
--     Money's read and write rules apply (budget.read, budget.write), because the lines are amounts.
-- (2) budget_items.scene_id: a budget line that is for one scene links it by id, in its own project (composite key). The scene
--     passport counted lines whose text said "Scene 12", which a renumbered scene broke. Backfilled only where exactly one
--     scene carries the number the text names.
--
-- Additive only: one new table, one new column, one new unique key, one trigger. Nothing is dropped or deleted.

-- (1) Contract lines -------------------------------------------------------------------------------------------------------

-- The composite key a contract line checks its document against (a line is always in its contract's project).
ALTER TABLE public.project_documents ADD CONSTRAINT project_documents_id_project_key UNIQUE (id, project_id);

CREATE TABLE public.contract_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  document_id uuid NOT NULL,
  description text NOT NULL CHECK (char_length(btrim(description)) BETWEEN 1 AND 200),
  amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  budget_item_id uuid,
  -- An account number of the line's own; null files it under its budget line's account, the chart's default.
  account_number integer CHECK (account_number IS NULL OR account_number BETWEEN 1 AND 99999),
  position integer NOT NULL DEFAULT 0,
  created_by uuid DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT contract_lines_document_fkey FOREIGN KEY (document_id, project_id)
    REFERENCES public.project_documents(id, project_id) ON DELETE CASCADE,
  CONSTRAINT contract_lines_budget_item_fkey FOREIGN KEY (budget_item_id, project_id)
    REFERENCES public.budget_items(id, project_id) ON DELETE SET NULL (budget_item_id)
);
CREATE INDEX contract_lines_document_idx ON public.contract_lines (document_id, position);
CREATE INDEX contract_lines_budget_item_idx ON public.contract_lines (budget_item_id, project_id);
CREATE INDEX contract_lines_project_idx ON public.contract_lines (project_id);

-- A line belongs to a contract, not to a permit or a release. Invoker: a writer who cannot read the document is refused too.
CREATE FUNCTION internal.contract_lines_on_contract() RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.project_documents d WHERE d.id = NEW.document_id AND d.project_id = NEW.project_id AND d.kind = 'contract') THEN
    RAISE EXCEPTION 'A contract line belongs to a contract in the same project' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION internal.contract_lines_on_contract() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER contract_lines_on_contract BEFORE INSERT OR UPDATE OF document_id, project_id ON public.contract_lines
  FOR EACH ROW EXECUTE FUNCTION internal.contract_lines_on_contract();
CREATE TRIGGER contract_lines_updated_at BEFORE UPDATE ON public.contract_lines
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

ALTER TABLE public.contract_lines ENABLE ROW LEVEL SECURITY;
CREATE POLICY "contract lines read" ON public.contract_lines FOR SELECT TO authenticated
  USING (internal.has_capability(project_id, 'budget.read'));
CREATE POLICY "contract lines add" ON public.contract_lines FOR INSERT TO authenticated
  WITH CHECK (internal.has_capability(project_id, 'budget.write'));
CREATE POLICY "contract lines change" ON public.contract_lines FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'budget.write')) WITH CHECK (internal.has_capability(project_id, 'budget.write'));
CREATE POLICY "contract lines remove" ON public.contract_lines FOR DELETE TO authenticated
  USING (internal.has_capability(project_id, 'budget.write'));
-- The agent layer, as lib/api/table-scopes.ts maps it (the same scopes as budget_items).
CREATE POLICY "agent scope read" ON public.contract_lines AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT internal.current_agent()) IS NULL OR internal.agent_may(project_id, 'budget.read'));
CREATE POLICY "agent scope add" ON public.contract_lines AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK ((SELECT internal.current_agent()) IS NULL OR internal.agent_may(project_id, 'budget.write'));
CREATE POLICY "agent scope change" ON public.contract_lines AS RESTRICTIVE FOR UPDATE TO authenticated
  USING ((SELECT internal.current_agent()) IS NULL OR internal.agent_may(project_id, 'budget.write'))
  WITH CHECK ((SELECT internal.current_agent()) IS NULL OR internal.agent_may(project_id, 'budget.write'));
CREATE POLICY "agent scope remove" ON public.contract_lines AS RESTRICTIVE FOR DELETE TO authenticated
  USING ((SELECT internal.current_agent()) IS NULL OR internal.agent_may(project_id, 'budget.write'));

REVOKE ALL ON public.contract_lines FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.contract_lines TO authenticated;
GRANT ALL ON public.contract_lines TO service_role;

-- (2) A budget line's scene ----------------------------------------------------------------------------------------------

ALTER TABLE public.budget_items ADD COLUMN scene_id uuid;
ALTER TABLE public.budget_items ADD CONSTRAINT budget_items_scene_fkey FOREIGN KEY (scene_id, project_id)
  REFERENCES public.scenes(id, project_id) ON DELETE SET NULL (scene_id);
CREATE INDEX budget_items_scene_idx ON public.budget_items (scene_id, project_id);

-- Backfill where the line's text names one scene ("Scene 12" in its description or category) and exactly one scene of the
-- project carries that label. Branched scripts repeat numbers: those stay unlinked, as the passport's text match did not
-- tell them apart either.
WITH named AS (
  SELECT project_id, coalesce(scene_label, scene_number::text) AS name, (array_agg(id))[1] AS id
  FROM public.scenes GROUP BY 1, 2 HAVING count(*) = 1
), said AS (
  SELECT b.id, b.project_id,
         (regexp_match(coalesce(b.description, '') || ' ' || coalesce(b.category, ''), '[Ss]cene ([0-9]+[A-Z]*)'))[1] AS name
  FROM public.budget_items b WHERE b.scene_id IS NULL
)
UPDATE public.budget_items b SET scene_id = n.id
  FROM said s JOIN named n ON n.project_id = s.project_id AND n.name = s.name
 WHERE b.id = s.id;
