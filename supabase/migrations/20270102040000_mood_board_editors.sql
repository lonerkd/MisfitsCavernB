-- Mood boards: per-person edit grants (BACKLOG 4.5, owner 2027-01-01).
-- A view-only or private board (mood_boards.access) is edited only by people who shape the project. This lets a board
-- name the people who may also edit it, one row per person and board. Only people who shape the project grant or take
-- a grant back; a granted person still has to be able to reach the project (each policy below keeps can_access_project),
-- and a grant never lets anyone see a private board they were not given: a grant on a private board lets that person see it.
-- The cards, groups and pins follow their board through the board's own policies, so they follow the grant too.
-- A grant does not widen who may delete a board or change its access beyond keeping it where it is.

CREATE TABLE public.mood_board_editors (
  board_id    uuid NOT NULL,
  project_id  uuid NOT NULL,
  user_id     uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  granted_by  uuid REFERENCES public.profiles(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (board_id, user_id),
  CONSTRAINT mood_board_editors_board_fkey FOREIGN KEY (board_id, project_id)
    REFERENCES public.mood_boards (id, project_id) ON DELETE CASCADE
);
CREATE INDEX mood_board_editors_user_idx ON public.mood_board_editors (user_id);
CREATE INDEX mood_board_editors_board_project_idx ON public.mood_board_editors (board_id, project_id);
CREATE INDEX mood_board_editors_granted_by_idx ON public.mood_board_editors (granted_by);
CREATE INDEX mood_board_editors_project_idx ON public.mood_board_editors (project_id);

ALTER TABLE public.mood_board_editors ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mood_board_editors FROM anon;
GRANT SELECT, INSERT, DELETE ON public.mood_board_editors TO authenticated;

-- One SELECT policy: people who shape the project see every grant; anyone else sees only their own.
CREATE POLICY "mood_board_editors view" ON public.mood_board_editors FOR SELECT TO authenticated
  USING (internal.can_access_project(project_id)
    AND (internal.can_shape_project(project_id) OR user_id = (SELECT auth.uid())));
CREATE POLICY "mood_board_editors insert" ON public.mood_board_editors FOR INSERT TO authenticated
  WITH CHECK (internal.can_shape_project(project_id));
CREATE POLICY "mood_board_editors delete" ON public.mood_board_editors FOR DELETE TO authenticated
  USING (internal.can_shape_project(project_id));
CREATE POLICY "agent scope" ON public.mood_board_editors AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT internal.current_agent()) IS NULL) WITH CHECK ((SELECT internal.current_agent()) IS NULL);

-- A grant goes only to someone who is on the project's confirmed crew.
CREATE FUNCTION internal.mood_board_editors_guard() RETURNS trigger
  LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.project_crew c
    WHERE c.project_id = NEW.project_id AND c.user_id = NEW.user_id AND coalesce(c.status, 'confirmed') = 'confirmed'
  ) THEN
    RAISE EXCEPTION 'A board can be shared only with someone on the project crew' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER mood_board_editors_guard BEFORE INSERT ON public.mood_board_editors
  FOR EACH ROW EXECUTE FUNCTION internal.mood_board_editors_guard();

-- Whether the caller holds a grant on this board. Reads the table as the caller, whose own row the policy above shows.
CREATE FUNCTION internal.is_board_editor(p_board uuid, p_project uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.mood_board_editors e
    WHERE e.board_id = p_board AND e.project_id = p_project AND e.user_id = (SELECT auth.uid())
  );
$$;
GRANT EXECUTE ON FUNCTION internal.is_board_editor(uuid, uuid) TO authenticated;

-- The board itself.
DROP POLICY "mood_boards view" ON public.mood_boards;
DROP POLICY "mood_boards update" ON public.mood_boards;
CREATE POLICY "mood_boards view" ON public.mood_boards FOR SELECT TO authenticated
  USING (internal.can_access_project(project_id)
    AND (access <> 'private' OR internal.can_shape_project(project_id) OR internal.is_board_editor(id, project_id)));
CREATE POLICY "mood_boards update" ON public.mood_boards FOR UPDATE TO authenticated
  USING (internal.can_access_project(project_id)
    AND (access = 'open' OR internal.can_shape_project(project_id) OR internal.is_board_editor(id, project_id)))
  WITH CHECK (internal.can_access_project(project_id)
    AND (access = 'open' OR internal.can_shape_project(project_id) OR internal.is_board_editor(id, project_id)));

-- Groups, cards and pins: the same test wherever they asked "open, or shapes the project".
DROP POLICY "mood_board_groups insert" ON public.mood_board_groups;
DROP POLICY "mood_board_groups update" ON public.mood_board_groups;
DROP POLICY "mood_board_groups delete" ON public.mood_board_groups;
CREATE POLICY "mood_board_groups insert" ON public.mood_board_groups FOR INSERT TO authenticated
  WITH CHECK (internal.can_access_project(project_id) AND created_by = (SELECT auth.uid()) AND EXISTS (
    SELECT 1 FROM public.mood_boards b WHERE b.id = mood_board_groups.board_id AND b.project_id = mood_board_groups.project_id
      AND (b.access = 'open' OR internal.can_shape_project(b.project_id) OR internal.is_board_editor(b.id, b.project_id))));
CREATE POLICY "mood_board_groups update" ON public.mood_board_groups FOR UPDATE TO authenticated
  USING (internal.can_access_project(project_id) AND EXISTS (
    SELECT 1 FROM public.mood_boards b WHERE b.id = mood_board_groups.board_id AND b.project_id = mood_board_groups.project_id
      AND (b.access = 'open' OR internal.can_shape_project(b.project_id) OR internal.is_board_editor(b.id, b.project_id))))
  WITH CHECK (internal.can_access_project(project_id) AND EXISTS (
    SELECT 1 FROM public.mood_boards b WHERE b.id = mood_board_groups.board_id AND b.project_id = mood_board_groups.project_id
      AND (b.access = 'open' OR internal.can_shape_project(b.project_id) OR internal.is_board_editor(b.id, b.project_id))));
CREATE POLICY "mood_board_groups delete" ON public.mood_board_groups FOR DELETE TO authenticated
  USING (internal.can_access_project(project_id) AND EXISTS (
    SELECT 1 FROM public.mood_boards b WHERE b.id = mood_board_groups.board_id AND b.project_id = mood_board_groups.project_id
      AND (b.access = 'open' OR internal.can_shape_project(b.project_id) OR internal.is_board_editor(b.id, b.project_id))));

DROP POLICY "mood_board_items insert" ON public.mood_board_items;
DROP POLICY "mood_board_items update" ON public.mood_board_items;
DROP POLICY "mood_board_items delete" ON public.mood_board_items;
CREATE POLICY "mood_board_items insert" ON public.mood_board_items FOR INSERT TO authenticated
  WITH CHECK (internal.can_access_project(project_id) AND created_by = (SELECT auth.uid()) AND EXISTS (
    SELECT 1 FROM public.mood_boards b WHERE b.id = mood_board_items.board_id AND b.project_id = mood_board_items.project_id
      AND (b.access = 'open' OR internal.can_shape_project(b.project_id) OR internal.is_board_editor(b.id, b.project_id))));
CREATE POLICY "mood_board_items update" ON public.mood_board_items FOR UPDATE TO authenticated
  USING (internal.can_access_project(project_id) AND EXISTS (
    SELECT 1 FROM public.mood_boards b WHERE b.id = mood_board_items.board_id AND b.project_id = mood_board_items.project_id
      AND (b.access = 'open' OR internal.can_shape_project(b.project_id) OR internal.is_board_editor(b.id, b.project_id))))
  WITH CHECK (internal.can_access_project(project_id) AND EXISTS (
    SELECT 1 FROM public.mood_boards b WHERE b.id = mood_board_items.board_id AND b.project_id = mood_board_items.project_id
      AND (b.access = 'open' OR internal.can_shape_project(b.project_id) OR internal.is_board_editor(b.id, b.project_id))));
CREATE POLICY "mood_board_items delete" ON public.mood_board_items FOR DELETE TO authenticated
  USING (internal.can_access_project(project_id) AND EXISTS (
    SELECT 1 FROM public.mood_boards b WHERE b.id = mood_board_items.board_id AND b.project_id = mood_board_items.project_id
      AND (b.access = 'open' OR internal.can_shape_project(b.project_id) OR internal.is_board_editor(b.id, b.project_id))));

DROP POLICY "mood_board_pins insert" ON public.mood_board_pins;
DROP POLICY "mood_board_pins update" ON public.mood_board_pins;
DROP POLICY "mood_board_pins delete" ON public.mood_board_pins;
CREATE POLICY "mood_board_pins insert" ON public.mood_board_pins FOR INSERT TO authenticated
  WITH CHECK (internal.can_access_project(project_id) AND created_by = (SELECT auth.uid()) AND EXISTS (
    SELECT 1 FROM public.mood_board_items i JOIN public.mood_boards b ON b.id = i.board_id AND b.project_id = i.project_id
    WHERE i.id = mood_board_pins.item_id AND i.project_id = mood_board_pins.project_id
      AND (b.access = 'open' OR internal.can_shape_project(b.project_id) OR internal.is_board_editor(b.id, b.project_id))));
CREATE POLICY "mood_board_pins update" ON public.mood_board_pins FOR UPDATE TO authenticated
  USING (internal.can_access_project(project_id) AND EXISTS (
    SELECT 1 FROM public.mood_board_items i JOIN public.mood_boards b ON b.id = i.board_id AND b.project_id = i.project_id
    WHERE i.id = mood_board_pins.item_id AND i.project_id = mood_board_pins.project_id
      AND (b.access = 'open' OR internal.can_shape_project(b.project_id) OR internal.is_board_editor(b.id, b.project_id))))
  WITH CHECK (internal.can_access_project(project_id) AND EXISTS (
    SELECT 1 FROM public.mood_board_items i JOIN public.mood_boards b ON b.id = i.board_id AND b.project_id = i.project_id
    WHERE i.id = mood_board_pins.item_id AND i.project_id = mood_board_pins.project_id
      AND (b.access = 'open' OR internal.can_shape_project(b.project_id) OR internal.is_board_editor(b.id, b.project_id))));
CREATE POLICY "mood_board_pins delete" ON public.mood_board_pins FOR DELETE TO authenticated
  USING (internal.can_access_project(project_id) AND EXISTS (
    SELECT 1 FROM public.mood_board_items i JOIN public.mood_boards b ON b.id = i.board_id AND b.project_id = i.project_id
    WHERE i.id = mood_board_pins.item_id AND i.project_id = mood_board_pins.project_id
      AND (b.access = 'open' OR internal.can_shape_project(b.project_id) OR internal.is_board_editor(b.id, b.project_id))));
