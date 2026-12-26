-- Intake becomes a layer (BACKLOG 3.87 + 3.88, build pack slice 2a): what the item came through, light metadata from a
-- safe unfurl, and its state: kept, promoted into the project (with the entity it became) or dismissed. Still private:
-- only its person reads or changes it, and the event log never tracks it. A daily cap stops a runaway client filling
-- the table. Existing rows (Capture's, since #1590) take the defaults (`paste`, `kept`); relabelling them is the
-- owner's call (build pack flag O1), in a migration of its own.
ALTER TABLE public.intake_items
  ADD COLUMN source text NOT NULL DEFAULT 'paste' CHECK (source IN ('paste', 'capture', 'share', 'api', 'mcp', 'import')),
  ADD COLUMN meta jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(meta) = 'object' AND octet_length(meta::text) <= 4096),
  ADD COLUMN state text NOT NULL DEFAULT 'kept' CHECK (state IN ('kept', 'promoted', 'dismissed')),
  ADD COLUMN promoted_item uuid,
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now(),
  ADD CONSTRAINT intake_items_promoted_fkey FOREIGN KEY (promoted_item, project_id)
    REFERENCES public.entities (id, project_id) ON DELETE SET NULL (promoted_item),
  ADD CONSTRAINT intake_items_promoted_state CHECK ((state = 'promoted') OR promoted_item IS NULL);
-- A full index on the foreign key's columns (the index-hygiene test requires one for every public foreign key).
CREATE INDEX intake_items_promoted_idx ON public.intake_items (promoted_item, project_id);
CREATE INDEX intake_items_user_created_idx ON public.intake_items (user_id, created_at DESC);
CREATE TRIGGER intake_items_touch_updated_at BEFORE UPDATE ON public.intake_items
  FOR EACH ROW EXECUTE FUNCTION internal.ad_touch_updated_at();

CREATE POLICY "intake change" ON public.intake_items FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()) AND internal.can_access_project(project_id))
  WITH CHECK (user_id = (SELECT auth.uid()) AND internal.can_access_project(project_id));
-- 20261223130000 grants nothing explicitly, so Supabase's default table grants let UPDATE reach raw, key and
-- project_id. Only these three columns may change: what was typed stays as typed (the persona test pins it).
REVOKE UPDATE ON public.intake_items FROM authenticated;
GRANT UPDATE (meta, state, promoted_item) ON public.intake_items TO authenticated;
REVOKE ALL ON public.intake_items FROM anon;

-- 500 new items a day per person, across projects.
CREATE FUNCTION internal.intake_daily_cap() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
begin
  if (select count(*) from public.intake_items i
       where i.user_id = new.user_id and i.created_at > now() - interval '1 day') >= 500 then
    raise exception 'intake_daily_cap' using errcode = 'P0001', hint = 'At most 500 items a day.';
  end if;
  return new;
end $$;
REVOKE ALL ON FUNCTION internal.intake_daily_cap() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER intake_items_daily_cap BEFORE INSERT ON public.intake_items
  FOR EACH ROW EXECUTE FUNCTION internal.intake_daily_cap();
