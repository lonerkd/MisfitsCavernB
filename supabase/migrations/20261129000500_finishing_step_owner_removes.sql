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

-- Adding back follows removing: once a project's path has steps, only the owner adds more, or crew could restore a removed step and
-- not take it out again. The first set-up (no step yet) stays open to whoever may add post items. Checked after the whole statement,
-- so a first set-up of many rows counts as one. No JWT (maintenance) is not someone adding a step.
CREATE FUNCTION internal.post_items_step_adds()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  -- Definer: a trigger that runs as the person cannot reach schema internal. It reads only whether this project already has steps.
  if (select auth.uid()) is not null and exists (
    select 1 from added a
     where a.step_key is not null and not internal.is_project_creator(a.project_id)
       and exists (select 1 from public.post_items pi
                    where pi.project_id = a.project_id and pi.step_key is not null
                      and not exists (select 1 from added n where n.id = pi.id))
  ) then
    raise exception 'Only the project owner can add steps to a path that is already set up' using errcode = '42501';
  end if;
  return null;
end;
$function$;
REVOKE ALL ON FUNCTION internal.post_items_step_adds() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER post_items_step_adds AFTER INSERT ON public.post_items REFERENCING NEW TABLE AS added
  FOR EACH STATEMENT EXECUTE FUNCTION internal.post_items_step_adds();
