-- Owner decision, 2026-11-29 (BACKLOG 3.52): only the project owner may remove a built-in step of the finishing path (a post item with
-- a step key). Removing one lifts the "after" rule that waits on it, so it is the owner's call. Items typed by hand are unchanged.

-- Restrictive: it narrows the delete half of "post_items access" and grants nothing. Cascades (a deleted project) are not subject to it.
CREATE POLICY "post_items step removal" ON public.post_items AS RESTRICTIVE FOR DELETE TO authenticated
  USING (step_key IS NULL OR internal.is_project_creator(project_id));

-- Without this, a step could be moved to a project of one's own, which removes it from this one.
CREATE FUNCTION internal.post_items_step_stays()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  raise exception 'A step of the finishing path keeps its place' using errcode = '42501';
end;
$function$;
REVOKE ALL ON FUNCTION internal.post_items_step_stays() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER post_items_step_stays BEFORE UPDATE OF project_id ON public.post_items FOR EACH ROW
  WHEN (OLD.step_key IS NOT NULL AND NEW.project_id IS DISTINCT FROM OLD.project_id)
  EXECUTE FUNCTION internal.post_items_step_stays();
