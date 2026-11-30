-- Permissions redesign, step 5: the library, the boards and references (plan §5.1, §6.1).
--   media, scene_media, character_media  add your own with media.write; change or remove your own with media.write, anyone's
--                                        with media.curate; archiving needs media.curate; publishing to the share link needs
--                                        share.publish (was owner-only, by accident of the first author)
--   mood_boards and their cards, pins    see: members (a private board: its creator and curators); edit: an open board with
--                                        media.write, a locked or private one by its creator (with media.write) or a curator
--   mood_board_shares                    share.publish, and seeing (read) or editing (write) the board itself
--   a card or pin on a board shared by a live link     share.publish too: adding to it is publishing
--   mood_boards                          maker and project are fixed; only the maker or a curator changes access
--   project_audio_references             personal: yours; on a project: media.write to add tags or change, media.curate to
--                                        remove someone else's
--   sfx_assets                           yours; adding one to a project needs media.write
--   storage `project-media`              upload with media.write; remove your own with media.write, anyone's with media.curate
-- A view-only member could upload, change media and edit open boards before.

CREATE FUNCTION pg_temp.drop_policies(t text) RETURNS void LANGUAGE plpgsql AS $$
declare r record;
begin
  for r in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
    execute format('DROP POLICY %I ON public.%I', r.policyname, t);
  end loop;
end $$;

-- ── Boards: one rule for seeing, one for editing ───────────────────────────────────────────────────────────────────────
CREATE FUNCTION internal.can_see_board(bid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.mood_boards b
    where b.id = bid and internal.can_access_project(b.project_id)
      and (b.access <> 'private' or b.created_by = (select auth.uid()) or internal.has_capability(b.project_id, 'media.curate'))
  );
$function$;
REVOKE ALL ON FUNCTION internal.can_see_board(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION internal.can_see_board(uuid) TO authenticated, service_role;

CREATE FUNCTION internal.can_edit_board(bid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.mood_boards b
    where b.id = bid and (
      internal.has_capability(b.project_id, 'media.curate')
      or (internal.has_capability(b.project_id, 'media.write')
          and (b.access = 'open' or b.created_by = (select auth.uid())))
    )
  );
$function$;
REVOKE ALL ON FUNCTION internal.can_edit_board(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION internal.can_edit_board(uuid) TO authenticated, service_role;

SELECT pg_temp.drop_policies('mood_boards');
CREATE POLICY "mood_boards read" ON public.mood_boards FOR SELECT TO authenticated
  USING (internal.can_access_project(project_id)
         AND (access <> 'private' OR created_by = (SELECT auth.uid()) OR internal.has_capability(project_id, 'media.curate')));
CREATE POLICY "mood_boards add" ON public.mood_boards FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'media.write'));
-- The new values must still be editable by the person (a writer cannot hand their board to someone else's lock).
CREATE POLICY "mood_boards change" ON public.mood_boards FOR UPDATE TO authenticated
  USING (internal.can_edit_board(id))
  WITH CHECK (internal.has_capability(project_id, 'media.curate')
              OR (internal.has_capability(project_id, 'media.write') AND (access = 'open' OR created_by = (SELECT auth.uid()))));
CREATE POLICY "mood_boards remove" ON public.mood_boards FOR DELETE TO authenticated USING (internal.can_edit_board(id));

-- A board keeps its maker and project; only its maker or a curator changes who may see and edit it. (The policy above lets
-- anyone with media.write edit an open board; without this they could make it theirs, or lock it.)
CREATE FUNCTION internal.mood_boards_keep_owner()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  if new.created_by is distinct from old.created_by or new.project_id is distinct from old.project_id then
    raise exception 'A board keeps its maker and its project' using errcode = '42501';
  end if;
  if new.access is distinct from old.access and old.created_by is distinct from (select auth.uid()) then
    perform internal.require_capability(old.project_id, 'media.curate');
  end if;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.mood_boards_keep_owner() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER mood_boards_keep_owner BEFORE UPDATE ON public.mood_boards FOR EACH ROW EXECUTE FUNCTION internal.mood_boards_keep_owner();

-- Is the board open to outsiders by a live link? Then adding to it is publishing.
CREATE FUNCTION internal.board_is_shared(bid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (select 1 from public.mood_board_shares s where s.board_id = bid and (s.expires_at is null or s.expires_at > now()));
$function$;
REVOKE ALL ON FUNCTION internal.board_is_shared(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION internal.board_is_shared(uuid) TO authenticated, service_role;

SELECT pg_temp.drop_policies('mood_board_items');
CREATE POLICY "mood_board_items read" ON public.mood_board_items FOR SELECT TO authenticated
  USING (internal.can_see_board(board_id)
         AND EXISTS (SELECT 1 FROM public.mood_boards b WHERE b.id = mood_board_items.board_id AND b.project_id = mood_board_items.project_id));
CREATE POLICY "mood_board_items add" ON public.mood_board_items FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()) AND internal.can_edit_board(board_id)
              AND EXISTS (SELECT 1 FROM public.mood_boards b WHERE b.id = mood_board_items.board_id AND b.project_id = mood_board_items.project_id)
              AND (NOT internal.board_is_shared(board_id) OR internal.has_capability(project_id, 'share.publish')));
CREATE POLICY "mood_board_items change" ON public.mood_board_items FOR UPDATE TO authenticated
  USING (internal.can_edit_board(board_id))
  WITH CHECK (internal.can_edit_board(board_id)
              AND EXISTS (SELECT 1 FROM public.mood_boards b WHERE b.id = mood_board_items.board_id AND b.project_id = mood_board_items.project_id)
              AND (NOT internal.board_is_shared(board_id) OR internal.has_capability(project_id, 'share.publish')));
CREATE POLICY "mood_board_items remove" ON public.mood_board_items FOR DELETE TO authenticated USING (internal.can_edit_board(board_id));

SELECT pg_temp.drop_policies('mood_board_pins');
CREATE POLICY "mood_board_pins read" ON public.mood_board_pins FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.mood_board_items i
                  WHERE i.id = mood_board_pins.item_id AND i.project_id = mood_board_pins.project_id AND internal.can_see_board(i.board_id)));
CREATE POLICY "mood_board_pins add" ON public.mood_board_pins FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid())
              AND EXISTS (SELECT 1 FROM public.mood_board_items i
                           WHERE i.id = mood_board_pins.item_id AND i.project_id = mood_board_pins.project_id AND internal.can_edit_board(i.board_id))
              AND (NOT EXISTS (SELECT 1 FROM public.mood_board_items i WHERE i.id = mood_board_pins.item_id AND internal.board_is_shared(i.board_id))
                   OR internal.has_capability(project_id, 'share.publish')));
CREATE POLICY "mood_board_pins change" ON public.mood_board_pins FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.mood_board_items i
                  WHERE i.id = mood_board_pins.item_id AND i.project_id = mood_board_pins.project_id AND internal.can_edit_board(i.board_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.mood_board_items i
                       WHERE i.id = mood_board_pins.item_id AND i.project_id = mood_board_pins.project_id AND internal.can_edit_board(i.board_id))
              AND (NOT EXISTS (SELECT 1 FROM public.mood_board_items i WHERE i.id = mood_board_pins.item_id AND internal.board_is_shared(i.board_id))
                   OR internal.has_capability(project_id, 'share.publish')));
CREATE POLICY "mood_board_pins remove" ON public.mood_board_pins FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.mood_board_items i
                  WHERE i.id = mood_board_pins.item_id AND i.project_id = mood_board_pins.project_id AND internal.can_edit_board(i.board_id)));

SELECT pg_temp.drop_policies('mood_board_shares');
-- A link is a key to one board: publishing it needs share.publish AND that board (seeing it to read its link, editing it to make,
-- change or close one), so a publisher cannot reach a private board they are not allowed to see.
CREATE POLICY "mood_board_shares read" ON public.mood_board_shares FOR SELECT TO authenticated
  USING (internal.has_capability(project_id, 'share.publish') AND internal.can_see_board(board_id));
CREATE POLICY "mood_board_shares add" ON public.mood_board_shares FOR INSERT TO authenticated
  WITH CHECK (internal.has_capability(project_id, 'share.publish') AND internal.can_edit_board(board_id) AND created_by = (SELECT auth.uid()));
CREATE POLICY "mood_board_shares change" ON public.mood_board_shares FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'share.publish') AND internal.can_edit_board(board_id))
  WITH CHECK (internal.has_capability(project_id, 'share.publish') AND internal.can_edit_board(board_id));
CREATE POLICY "mood_board_shares remove" ON public.mood_board_shares FOR DELETE TO authenticated
  USING (internal.has_capability(project_id, 'share.publish') AND internal.can_edit_board(board_id));

-- ── The library ────────────────────────────────────────────────────────────────────────────────────────────────────────
SELECT pg_temp.drop_policies('media');
CREATE POLICY "media read" ON public.media FOR SELECT TO authenticated USING (internal.can_access_project(project_id));
CREATE POLICY "media add" ON public.media FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'media.write'));
CREATE POLICY "media change" ON public.media FOR UPDATE TO authenticated
  USING ((created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'media.write')) OR internal.has_capability(project_id, 'media.curate'))
  WITH CHECK ((created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'media.write')) OR internal.has_capability(project_id, 'media.curate'));
CREATE POLICY "media remove" ON public.media FOR DELETE TO authenticated
  USING ((created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'media.write')) OR internal.has_capability(project_id, 'media.curate'));

CREATE OR REPLACE FUNCTION internal.media_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if tg_op = 'UPDATE' then
    if new.project_id <> old.project_id
       or new.storage_path is distinct from old.storage_path
       or new.external_url is distinct from old.external_url
       or new.created_by is distinct from old.created_by
       or new.created_at <> old.created_at then
      raise exception 'A media item''s project, source and author cannot be changed' using errcode = '42501';
    end if;
    new.updated_at := now();
  end if;
  -- Putting something on the project's public share link is publishing.
  if new.shared and (tg_op = 'INSERT' or not old.shared) and (select auth.uid()) is not null then
    perform internal.require_capability(new.project_id, 'share.publish');
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION internal.media_lifecycle_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if ((tg_op = 'INSERT' and new.lifecycle <> 'working') or (tg_op = 'UPDATE' and new.lifecycle is distinct from old.lifecycle))
     and (select auth.uid()) is not null
     and current_setting('mc.phase_gate', true) is distinct from 'on' then
    -- (advance_phase sets mc.phase_gate after checking project.setup: the gate archives, not the person.)
    perform internal.require_capability(new.project_id, 'media.curate');
  end if;
  if new.lifecycle = 'archived' then
    new.shared := false;
  end if;
  return new;
end;
$function$;

SELECT pg_temp.drop_policies('scene_media');
CREATE POLICY "scene_media read" ON public.scene_media FOR SELECT TO authenticated USING (internal.can_access_project(project_id));
CREATE POLICY "scene_media add" ON public.scene_media FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'media.write'));
CREATE POLICY "scene_media change" ON public.scene_media FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'media.write')) WITH CHECK (internal.has_capability(project_id, 'media.write'));
CREATE POLICY "scene_media remove" ON public.scene_media FOR DELETE TO authenticated
  USING ((created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'media.write')) OR internal.has_capability(project_id, 'media.curate'));

SELECT pg_temp.drop_policies('character_media');
CREATE POLICY "character_media read" ON public.character_media FOR SELECT TO authenticated USING (internal.can_access_project(project_id));
CREATE POLICY "character_media add" ON public.character_media FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'media.write')
    AND EXISTS (SELECT 1 FROM public.script_characters c JOIN public.scripts s ON s.id = c.script_id
                 WHERE c.id = character_media.character_id AND s.project_id = character_media.project_id));
CREATE POLICY "character_media remove" ON public.character_media FOR DELETE TO authenticated
  USING ((created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'media.write')) OR internal.has_capability(project_id, 'media.curate'));

-- ── Music, sound and effects references ────────────────────────────────────────────────────────────────────────────────
SELECT pg_temp.drop_policies('project_audio_references');
CREATE POLICY "project_audio_references read" ON public.project_audio_references FOR SELECT TO authenticated
  USING (added_by = (SELECT auth.uid()) OR (project_id IS NOT NULL AND internal.can_access_project(project_id)));
CREATE POLICY "project_audio_references add" ON public.project_audio_references FOR INSERT TO authenticated
  WITH CHECK (added_by = (SELECT auth.uid()) AND (project_id IS NULL OR internal.has_capability(project_id, 'media.write')));
CREATE POLICY "project_audio_references change" ON public.project_audio_references FOR UPDATE TO authenticated
  USING ((project_id IS NULL AND added_by = (SELECT auth.uid())) OR (project_id IS NOT NULL AND internal.has_capability(project_id, 'media.write')))
  WITH CHECK ((project_id IS NULL AND added_by = (SELECT auth.uid())) OR (project_id IS NOT NULL AND internal.has_capability(project_id, 'media.write')));
CREATE POLICY "project_audio_references remove" ON public.project_audio_references FOR DELETE TO authenticated
  USING ((added_by = (SELECT auth.uid()) AND (project_id IS NULL OR internal.has_capability(project_id, 'media.write')))
         OR (project_id IS NOT NULL AND internal.has_capability(project_id, 'media.curate')));

SELECT pg_temp.drop_policies('sfx_assets');
CREATE POLICY "sfx_assets read" ON public.sfx_assets FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (project_id IS NOT NULL AND internal.can_access_project(project_id)));
CREATE POLICY "sfx_assets add" ON public.sfx_assets FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND (project_id IS NULL OR internal.has_capability(project_id, 'media.write')));
CREATE POLICY "sfx_assets change" ON public.sfx_assets FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()) AND (project_id IS NULL OR internal.has_capability(project_id, 'media.write')));
CREATE POLICY "sfx_assets remove" ON public.sfx_assets FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

-- ── The project-media bucket ───────────────────────────────────────────────────────────────────────────────────────────
DROP POLICY "project-media: members upload" ON storage.objects;
DROP POLICY "project-media: uploader or owner deletes" ON storage.objects;
CREATE POLICY "project-media: upload" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'project-media' AND internal.has_capability(internal.path_project_id(name), 'media.write'));
CREATE POLICY "project-media: remove" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'project-media' AND (
    (owner_id = ((SELECT auth.uid()))::text AND internal.has_capability(internal.path_project_id(name), 'media.write'))
    OR internal.has_capability(internal.path_project_id(name), 'media.curate')));

-- The helpers above are for this file only (one session runs every migration).
DROP FUNCTION pg_temp.drop_policies(text);
