-- Permissions redesign, step 2: the script and the story (plan §5.1).
-- Reading stays with whoever can open the project (or the script); every write needs `script.write` (a personal script: its
-- author). Before this a view-only member could rewrite the script, its characters, revisions and metadata; the story
-- interview, the world and change reviews were owner-only by accident. Comments (margin notes, project notes) need
-- `project.comment`, which every access level holds. The live script channel only takes edits from writers.

CREATE FUNCTION pg_temp.drop_policies(t text) RETURNS void LANGUAGE plpgsql AS $$
declare r record;
begin
  for r in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
    execute format('DROP POLICY %I ON public.%I', r.policyname, t);
  end loop;
end $$;

-- A table whose rows belong to a project: read by its members, written with one capability.
CREATE FUNCTION pg_temp.project_table(t text, cap text) RETURNS void LANGUAGE plpgsql AS $$
begin
  perform pg_temp.drop_policies(t);
  execute format('CREATE POLICY "%s read" ON public.%I FOR SELECT TO authenticated USING (internal.can_access_project(project_id))', t, t);
  execute format('CREATE POLICY "%s add" ON public.%I FOR INSERT TO authenticated WITH CHECK (internal.has_capability(project_id, %L))', t, t, cap);
  execute format('CREATE POLICY "%s change" ON public.%I FOR UPDATE TO authenticated USING (internal.has_capability(project_id, %L)) WITH CHECK (internal.has_capability(project_id, %L))', t, t, cap, cap);
  execute format('CREATE POLICY "%s remove" ON public.%I FOR DELETE TO authenticated USING (internal.has_capability(project_id, %L))', t, t, cap);
end $$;

-- A table whose rows belong to a script: read through the script, written by whoever may change the script.
CREATE FUNCTION pg_temp.script_table(t text) RETURNS void LANGUAGE plpgsql AS $$
begin
  perform pg_temp.drop_policies(t);
  execute format('CREATE POLICY "%s read" ON public.%I FOR SELECT TO authenticated USING (internal.can_access_script(script_id))', t, t);
  execute format('CREATE POLICY "%s add" ON public.%I FOR INSERT TO authenticated WITH CHECK (internal.can_write_script(script_id))', t, t);
  execute format('CREATE POLICY "%s change" ON public.%I FOR UPDATE TO authenticated USING (internal.can_write_script(script_id)) WITH CHECK (internal.can_write_script(script_id))', t, t);
  execute format('CREATE POLICY "%s remove" ON public.%I FOR DELETE TO authenticated USING (internal.can_write_script(script_id))', t, t);
end $$;

-- ── Scripts ────────────────────────────────────────────────────────────────────────────────────────────────────────────
SELECT pg_temp.drop_policies('scripts');
CREATE POLICY "scripts read" ON public.scripts FOR SELECT TO authenticated
  USING ((project_id IS NULL AND created_by = (SELECT auth.uid())) OR (project_id IS NOT NULL AND internal.can_access_project(project_id)));
CREATE POLICY "scripts add" ON public.scripts FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()) AND (project_id IS NULL OR internal.has_capability(project_id, 'script.write')));
CREATE POLICY "scripts change" ON public.scripts FOR UPDATE TO authenticated
  USING ((project_id IS NULL AND created_by = (SELECT auth.uid())) OR (project_id IS NOT NULL AND internal.has_capability(project_id, 'script.write')))
  WITH CHECK ((project_id IS NULL AND created_by = (SELECT auth.uid())) OR (project_id IS NOT NULL AND internal.has_capability(project_id, 'script.write')));
-- A whole script is removed by its author (who still writes), or by whoever sets the project up.
CREATE POLICY "scripts remove" ON public.scripts FOR DELETE TO authenticated
  USING ((project_id IS NULL AND created_by = (SELECT auth.uid()))
         OR (project_id IS NOT NULL AND (internal.has_capability(project_id, 'project.setup')
             OR (created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'script.write')))));

SELECT pg_temp.script_table('script_characters');
SELECT pg_temp.script_table('script_metadata');
SELECT pg_temp.script_table('script_revisions');

SELECT pg_temp.drop_policies('script_stash');
CREATE POLICY "script_stash read" ON public.script_stash FOR SELECT TO authenticated USING (internal.can_access_script(script_id));
CREATE POLICY "script_stash add" ON public.script_stash FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()) AND internal.can_write_script(script_id));
CREATE POLICY "script_stash remove" ON public.script_stash FOR DELETE TO authenticated USING (internal.can_write_script(script_id));

-- A project script is shared by link only by someone who publishes share links; a personal one by its author.
CREATE OR REPLACE FUNCTION internal.scripts_share_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  -- Rows written without a signed-in user (the service role, maintenance) have no caller and aren't sharing anything.
  if (select auth.uid()) is null then
    return new;
  end if;
  if tg_op = 'UPDATE'
     and new.shared is not distinct from old.shared
     and new.share_token is not distinct from old.share_token then
    return new;
  end if;
  if tg_op = 'INSERT' and not coalesce(new.shared, false) then
    return new;
  end if;
  if new.project_id is null then
    if new.created_by is distinct from (select auth.uid()) then
      raise exception 'Only the script''s owner can share it' using errcode = '42501';
    end if;
  else
    perform internal.require_capability(new.project_id, 'share.publish');
  end if;
  if new.share_token is null or length(new.share_token) < 24 or new.share_token !~ '^[A-Za-z0-9_-]+$' then
    raise exception 'A share link needs a long random token' using errcode = '22023';
  end if;
  return new;
end;
$function$;

-- ── Comments ───────────────────────────────────────────────────────────────────────────────────────────────────────────
SELECT pg_temp.drop_policies('script_annotations');
CREATE POLICY "script_annotations read" ON public.script_annotations FOR SELECT TO authenticated
  USING (internal.can_access_project(project_id));
CREATE POLICY "script_annotations add" ON public.script_annotations FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'project.comment'));
CREATE POLICY "script_annotations remove" ON public.script_annotations FOR DELETE TO authenticated
  USING (created_by = (SELECT auth.uid()) OR internal.has_capability(project_id, 'project.setup'));

SELECT pg_temp.drop_policies('notes');
CREATE POLICY "notes read" ON public.notes FOR SELECT TO authenticated
  USING (created_by = (SELECT auth.uid())
         OR (scope = 'project' AND internal.can_access_project(project_id))
         OR (scope = 'writer' AND internal.can_access_script(script_id)));
CREATE POLICY "notes add" ON public.notes FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()) AND (
    (scope = 'private' AND (project_id IS NULL OR internal.can_access_project(project_id)) AND (script_id IS NULL OR internal.can_access_script(script_id)))
    OR (scope = 'project' AND internal.has_capability(project_id, 'project.comment'))
    OR (scope = 'writer' AND internal.can_write_script(script_id))));
CREATE POLICY "notes change" ON public.notes FOR UPDATE TO authenticated
  USING (created_by = (SELECT auth.uid()) AND (
    scope = 'private'
    OR (scope = 'project' AND internal.has_capability(project_id, 'project.comment'))
    OR (scope = 'writer' AND internal.can_write_script(script_id))))
  WITH CHECK (created_by = (SELECT auth.uid()));
CREATE POLICY "notes remove" ON public.notes FOR DELETE TO authenticated
  USING (created_by = (SELECT auth.uid()) OR (scope = 'project' AND internal.has_capability(project_id, 'project.setup')));

-- ── Characters and the story ───────────────────────────────────────────────────────────────────────────────────────────
SELECT pg_temp.project_table('characters', 'script.write');
SELECT pg_temp.project_table('project_beats', 'script.write');
SELECT pg_temp.project_table('worlds', 'script.write');
SELECT pg_temp.project_table('reading_corrections', 'script.write');
SELECT pg_temp.project_table('reading_line_overrides', 'script.write');
SELECT pg_temp.project_table('change_reviews', 'script.write');

SELECT pg_temp.drop_policies('story_interviews');
CREATE POLICY "story_interviews read" ON public.story_interviews FOR SELECT TO authenticated USING (internal.can_access_project(project_id));
CREATE POLICY "story_interviews add" ON public.story_interviews FOR INSERT TO authenticated WITH CHECK (internal.has_capability(project_id, 'script.write'));
CREATE POLICY "story_interviews change" ON public.story_interviews FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'script.write')) WITH CHECK (internal.has_capability(project_id, 'script.write'));

SELECT pg_temp.drop_policies('character_cards');
CREATE POLICY "character_cards read" ON public.character_cards FOR SELECT TO authenticated USING (internal.can_access_project(project_id));
CREATE POLICY "character_cards add" ON public.character_cards FOR INSERT TO authenticated
  WITH CHECK (internal.has_capability(project_id, 'script.write') AND updated_by = (SELECT auth.uid())
    AND EXISTS (SELECT 1 FROM public.script_characters c JOIN public.scripts s ON s.id = c.script_id
                 WHERE c.id = character_cards.character_id AND s.project_id = character_cards.project_id));
CREATE POLICY "character_cards change" ON public.character_cards FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'script.write'))
  WITH CHECK (internal.has_capability(project_id, 'script.write') AND updated_by = (SELECT auth.uid())
    AND EXISTS (SELECT 1 FROM public.script_characters c JOIN public.scripts s ON s.id = c.script_id
                 WHERE c.id = character_cards.character_id AND s.project_id = character_cards.project_id));
CREATE POLICY "character_cards remove" ON public.character_cards FOR DELETE TO authenticated USING (internal.has_capability(project_id, 'script.write'));

SELECT pg_temp.drop_policies('character_arcs');
CREATE POLICY "character_arcs read" ON public.character_arcs FOR SELECT TO authenticated USING (internal.can_access_project(project_id));
CREATE POLICY "character_arcs add" ON public.character_arcs FOR INSERT TO authenticated
  WITH CHECK (internal.has_capability(project_id, 'script.write') AND created_by = (SELECT auth.uid())
    AND EXISTS (SELECT 1 FROM public.script_characters c JOIN public.scripts s ON s.id = c.script_id
                 WHERE c.id = character_arcs.character_id AND s.project_id = character_arcs.project_id));
CREATE POLICY "character_arcs change" ON public.character_arcs FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'script.write'))
  WITH CHECK (internal.has_capability(project_id, 'script.write')
    AND EXISTS (SELECT 1 FROM public.script_characters c JOIN public.scripts s ON s.id = c.script_id
                 WHERE c.id = character_arcs.character_id AND s.project_id = character_arcs.project_id));
CREATE POLICY "character_arcs remove" ON public.character_arcs FOR DELETE TO authenticated USING (internal.has_capability(project_id, 'script.write'));

SELECT pg_temp.drop_policies('character_relationships');
CREATE POLICY "character_relationships read" ON public.character_relationships FOR SELECT TO authenticated USING (internal.can_access_project(project_id));
CREATE POLICY "character_relationships add" ON public.character_relationships FOR INSERT TO authenticated
  WITH CHECK (internal.has_capability(project_id, 'script.write') AND created_by = (SELECT auth.uid())
    AND (SELECT count(*) FROM public.script_characters c JOIN public.scripts s ON s.id = c.script_id
          WHERE c.id = ANY (ARRAY[character_relationships.character_id, character_relationships.other_id])
            AND s.project_id = character_relationships.project_id) = 2);
CREATE POLICY "character_relationships change" ON public.character_relationships FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'script.write'))
  WITH CHECK (internal.has_capability(project_id, 'script.write')
    AND (SELECT count(*) FROM public.script_characters c JOIN public.scripts s ON s.id = c.script_id
          WHERE c.id = ANY (ARRAY[character_relationships.character_id, character_relationships.other_id])
            AND s.project_id = character_relationships.project_id) = 2);
CREATE POLICY "character_relationships remove" ON public.character_relationships FOR DELETE TO authenticated USING (internal.has_capability(project_id, 'script.write'));

-- ── The live script channel: anyone who reads the script may listen; only a writer may send edits ──────────────────────
DROP POLICY "realtime: topic writers" ON realtime.messages;
CREATE POLICY "realtime: topic writers"
  ON realtime.messages FOR INSERT TO authenticated
  WITH CHECK (
    CASE
      WHEN (SELECT realtime.topic()) ~ '^script_[0-9a-f-]{36}$'
        THEN internal.can_write_script(substring((SELECT realtime.topic()) FROM 8)::uuid)
      WHEN (SELECT realtime.topic()) ~ '^(typing|voice):[0-9a-f-]{36}$'
        THEN internal.can_view_channel(split_part((SELECT realtime.topic()), ':', 2)::uuid)
      WHEN (SELECT realtime.topic()) ~ '^presence:project_[0-9a-f-]{36}$'
        THEN internal.can_access_project(substring((SELECT realtime.topic()) FROM 18)::uuid)
      WHEN (SELECT realtime.topic()) = 'lounge-presence'
        THEN true
      ELSE false
    END
  );

-- The helpers above are for this file only (one session runs every migration).
DROP FUNCTION pg_temp.drop_policies(text);
DROP FUNCTION pg_temp.project_table(text, text);
DROP FUNCTION pg_temp.script_table(text);

-- A project script stays the project's: nobody moves it out (into their own scripts or another project), and nobody changes who
-- wrote it. A personal script may still be brought into a project (the policy asks script.write there).
CREATE FUNCTION internal.scripts_keep_home()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  if new.created_by is distinct from old.created_by then
    raise exception 'A script keeps its author' using errcode = '42501';
  end if;
  if old.project_id is not null and new.project_id is distinct from old.project_id then
    raise exception 'A project''s script stays in the project' using errcode = '42501';
  end if;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.scripts_keep_home() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER scripts_keep_home BEFORE UPDATE ON public.scripts FOR EACH ROW EXECUTE FUNCTION internal.scripts_keep_home();
