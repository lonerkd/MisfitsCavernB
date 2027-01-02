-- A granted editor (20270102040000) may work on a view-only or private board, but the row policy cannot compare the old
-- and the new row, so it also let them change who sees the board. Only people who shape the project (or a trusted
-- session with no signed-in person, such as the service role) may change who the board is for, which project it belongs
-- to, or who made it. Renaming and folding stay with anyone who may edit the board.
CREATE OR REPLACE FUNCTION internal.mood_boards_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (SELECT auth.uid()) IS NOT NULL
     AND (NEW.access IS DISTINCT FROM OLD.access
          OR NEW.project_id IS DISTINCT FROM OLD.project_id
          OR NEW.created_by IS DISTINCT FROM OLD.created_by)
     AND NOT internal.can_shape_project(OLD.project_id) THEN
    RAISE EXCEPTION 'Only people who shape the project change who a board is for' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION internal.mood_boards_guard() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION internal.mood_boards_guard() TO service_role;

CREATE TRIGGER mood_boards_guard BEFORE UPDATE ON public.mood_boards
  FOR EACH ROW EXECUTE FUNCTION internal.mood_boards_guard();
