-- Permissions redesign, part 3, the script and story (plan: plans/2026-11-30-permissions-redesign.md §10).
--
-- Every write to the script and its story records needs `script.write` (a personal script: its author). Before this,
-- anyone who could open the project could rewrite the script, its characters, revisions, metadata, beats and reading
-- fixes, and anyone who shapes the project could rewrite character cards, arcs and relationships.
--
-- Added as RESTRICTIVE policies beside the existing ones, so nothing is dropped: reading is unchanged, the agent limits
-- (20261227020000) and the same-project and author checks in today's policies all still apply, and the owner, who holds
-- every capability, can still do everything. Margin notes and project notes (comments) are not touched here.
-- `story_interviews` and `worlds` stay owner-written: who else may answer them is the owner's call (BACKLOG 3.25).

CREATE FUNCTION pg_temp.writers_only(t text, cond text) RETURNS void LANGUAGE plpgsql AS $$
begin
  execute format('CREATE POLICY "%s script writers add" ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (%s)', t, t, cond);
  execute format('CREATE POLICY "%s script writers change" ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (%s) WITH CHECK (%s)', t, t, cond, cond);
  execute format('CREATE POLICY "%s script writers remove" ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING (%s)', t, t, cond);
end $$;

-- A project script needs `script.write`; a personal script is left to its own author rule.
SELECT pg_temp.writers_only('scripts', 'project_id IS NULL OR internal.has_capability(project_id, ''script.write'')');

-- Rows that belong to a script: whoever may change that script.
SELECT pg_temp.writers_only(t, 'internal.can_write_script(script_id)')
FROM unnest(ARRAY['script_characters', 'script_revisions', 'script_metadata', 'script_stash']) AS t;

-- Rows that belong to a project's story.
SELECT pg_temp.writers_only(t, 'internal.has_capability(project_id, ''script.write'')')
FROM unnest(ARRAY['character_cards', 'character_arcs', 'character_relationships', 'project_beats', 'reading_corrections', 'reading_line_overrides']) AS t;

-- `characters` is written by casting (a candidate or audition for a new name) and call sheets (a call for a name) too,
-- so whoever decides casting or issues call sheets may write it as well as the script's writers.
SELECT pg_temp.writers_only('characters', 'internal.has_capability(project_id, ''script.write'') OR internal.has_capability(project_id, ''casting.decide'') OR internal.has_capability(project_id, ''callsheet.issue'')');

-- A script's live channel carries edits to the script, so writing to it follows the same rule as writing the script
-- (`can_write_script`, which needs `script.write`); reading it is unchanged. The other topics are as they were.
ALTER POLICY "realtime: topic writers" ON realtime.messages WITH CHECK (
  CASE
    WHEN ((SELECT realtime.topic() AS topic) ~ '^script_[0-9a-f-]{36}$'::text) THEN internal.can_write_script((SUBSTRING((SELECT realtime.topic() AS topic) FROM 8))::uuid)
    WHEN ((SELECT realtime.topic() AS topic) ~ '^(typing|voice):[0-9a-f-]{36}$'::text) THEN internal.can_view_channel((split_part((SELECT realtime.topic() AS topic), ':'::text, 2))::uuid)
    WHEN ((SELECT realtime.topic() AS topic) ~ '^presence:project_[0-9a-f-]{36}$'::text) THEN internal.can_access_project((SUBSTRING((SELECT realtime.topic() AS topic) FROM 18))::uuid)
    WHEN ((SELECT realtime.topic() AS topic) = 'lounge-presence'::text) THEN true
    ELSE false
  END
);
