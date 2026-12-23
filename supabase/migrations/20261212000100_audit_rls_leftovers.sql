-- Audit leftovers that live in policies (BACKLOG 3.65, 3.64; found 2026-12-10 and 2026-12-05).

-- 1. A hidden media item (an admin took it down) left its film-graph entity readable by every crew
--    member (the entity's label is the media title), and crew could still update the hidden row.
--    Both now follow "media view": the uploader and the project owner keep it, nobody else.
DROP POLICY "entities read" ON public.entities;
CREATE POLICY "entities read" ON public.entities FOR SELECT TO authenticated
  USING (internal.can_access_project(project_id)
    AND (kind <> 'brand_rule' OR internal.can_shape_project(project_id))
    AND (kind <> 'note' OR internal.is_project_creator(project_id) OR internal.is_project_member(project_id))
    -- A media entity is readable exactly when its media row is: the subquery runs under "media view",
    -- so a hidden item's entity goes with it, with no definer function.
    AND (kind <> 'media' OR EXISTS (SELECT 1 FROM public.media m WHERE m.id = entities.id)));

DROP POLICY "media update" ON public.media;
CREATE POLICY "media update" ON public.media FOR UPDATE TO authenticated
  USING (internal.can_access_project(project_id)
    AND (hidden_at IS NULL OR created_by = (select auth.uid()) OR internal.is_project_creator(project_id)))
  WITH CHECK (internal.can_access_project(project_id)
    AND (hidden_at IS NULL OR created_by = (select auth.uid()) OR internal.is_project_creator(project_id)));

-- 2. A performer could delete their own tape after the team dismissed it, then send it again as new.
--    They may withdraw only while the tape is still new; the casting team can remove any.
DROP POLICY "casting_tape_submissions remove" ON public.casting_tape_submissions;
CREATE POLICY "casting_tape_submissions remove" ON public.casting_tape_submissions FOR DELETE TO authenticated
  USING (internal.has_capability(project_id, 'casting.decide')
    OR (user_id = (select auth.uid()) AND status = 'new'));

-- 3. Casting notes, auditions and the decision history were the owner's alone, while every other casting
--    table answers to "Decide casting". A crew member who decides casting could cast someone but the
--    history line was refused. They follow casting.decide now; the author columns are pinned to the writer.
DROP POLICY "casting_notes_insert" ON public.casting_notes;
DROP POLICY "casting_notes_update" ON public.casting_notes;
DROP POLICY "casting_notes_delete" ON public.casting_notes;
CREATE POLICY "casting_notes_insert" ON public.casting_notes FOR INSERT TO authenticated
  WITH CHECK (internal.has_capability(project_id, 'casting.decide')
    AND (created_by IS NULL OR created_by = (select auth.uid())));
CREATE POLICY "casting_notes_update" ON public.casting_notes FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'casting.decide'))
  WITH CHECK (internal.has_capability(project_id, 'casting.decide'));
CREATE POLICY "casting_notes_delete" ON public.casting_notes FOR DELETE TO authenticated
  USING (internal.has_capability(project_id, 'casting.decide'));

DROP POLICY "casting_auditions_insert" ON public.casting_auditions;
DROP POLICY "casting_auditions_update" ON public.casting_auditions;
DROP POLICY "casting_auditions_delete" ON public.casting_auditions;
CREATE POLICY "casting_auditions_insert" ON public.casting_auditions FOR INSERT TO authenticated
  WITH CHECK (internal.has_capability(project_id, 'casting.decide')
    AND (created_by IS NULL OR created_by = (select auth.uid())));
CREATE POLICY "casting_auditions_update" ON public.casting_auditions FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'casting.decide'))
  WITH CHECK (internal.has_capability(project_id, 'casting.decide'));
CREATE POLICY "casting_auditions_delete" ON public.casting_auditions FOR DELETE TO authenticated
  USING (internal.has_capability(project_id, 'casting.decide'));

-- An update cannot move a note's or an audition's author: with every decider able to edit, the author is
-- pinned the way the audition days' and slots' are (review of 2026-12-12).
CREATE FUNCTION internal.casting_notes_keep_author()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  new.created_by := old.created_by;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.casting_notes_keep_author() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER casting_notes_keep_author BEFORE UPDATE ON public.casting_notes
  FOR EACH ROW EXECUTE FUNCTION internal.casting_notes_keep_author();

CREATE FUNCTION internal.casting_auditions_keep_author()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  new.created_by := old.created_by;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.casting_auditions_keep_author() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER casting_auditions_keep_author BEFORE UPDATE ON public.casting_auditions
  FOR EACH ROW EXECUTE FUNCTION internal.casting_auditions_keep_author();

DROP POLICY "casting_history_insert" ON public.casting_history;
CREATE POLICY "casting_history_insert" ON public.casting_history FOR INSERT TO authenticated
  WITH CHECK (internal.has_capability(project_id, 'casting.decide')
    AND (actor_id IS NULL OR actor_id = (select auth.uid())));
