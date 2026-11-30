-- Permissions redesign, step 3: scenes, the breakdown, shots and locations (plan §5.1).
-- Every one of these tables let any member, a view-only one included, write through `can_access_project`.
--   scenes                      add and remove: script.write (the script makes them); change: script.write, breakdown.write
--                               or schedule.write (the story fields, the tags and the strip all live on the scene)
--   scene_characters            script.write or breakdown.write
--   scene_states(+_elements)    breakdown.write (continuity)
--   breakdown_*, scene_elements breakdown.write
--   shots                       shots.write
--   project_locations           locations.write
-- The film graph's link triggers (a scene's place and day, a location's scenes, a call's or a casting's character, a day's
-- call sheet date, a removed scene's records) keep derived rows in step with the row the person was allowed to write; they
-- now run as definer, so a writer adding a scene does not also need the schedule's or the locations' rights.

CREATE FUNCTION pg_temp.drop_policies(t text) RETURNS void LANGUAGE plpgsql AS $$
declare r record;
begin
  for r in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
    execute format('DROP POLICY %I ON public.%I', r.policyname, t);
  end loop;
end $$;

-- Read by members; written with any one of the capabilities in `caps` (add / change / remove each take their own list).
CREATE FUNCTION pg_temp.project_table(t text, add_caps text[], change_caps text[], remove_caps text[]) RETURNS void LANGUAGE plpgsql AS $$
declare
  a text := (select string_agg(format('internal.has_capability(project_id, %L)', c), ' OR ') from unnest(add_caps) c);
  u text := (select string_agg(format('internal.has_capability(project_id, %L)', c), ' OR ') from unnest(change_caps) c);
  d text := (select string_agg(format('internal.has_capability(project_id, %L)', c), ' OR ') from unnest(remove_caps) c);
begin
  perform pg_temp.drop_policies(t);
  execute format('CREATE POLICY "%s read" ON public.%I FOR SELECT TO authenticated USING (internal.can_access_project(project_id))', t, t);
  execute format('CREATE POLICY "%s add" ON public.%I FOR INSERT TO authenticated WITH CHECK (%s)', t, t, a);
  execute format('CREATE POLICY "%s change" ON public.%I FOR UPDATE TO authenticated USING (%s) WITH CHECK (%s)', t, t, u, u);
  execute format('CREATE POLICY "%s remove" ON public.%I FOR DELETE TO authenticated USING (%s)', t, t, d);
end $$;

SELECT pg_temp.project_table('scenes', ARRAY['script.write'], ARRAY['script.write', 'breakdown.write', 'schedule.write'], ARRAY['script.write']);
SELECT pg_temp.project_table('scene_characters', ARRAY['script.write', 'breakdown.write'], ARRAY['script.write', 'breakdown.write'], ARRAY['script.write', 'breakdown.write']);
SELECT pg_temp.project_table('scene_states', ARRAY['breakdown.write'], ARRAY['breakdown.write'], ARRAY['breakdown.write']);
SELECT pg_temp.project_table('scene_state_elements', ARRAY['breakdown.write'], ARRAY['breakdown.write'], ARRAY['breakdown.write']);
SELECT pg_temp.project_table('scene_elements', ARRAY['breakdown.write'], ARRAY['breakdown.write'], ARRAY['breakdown.write']);
SELECT pg_temp.project_table('breakdown_elements', ARRAY['breakdown.write'], ARRAY['breakdown.write'], ARRAY['breakdown.write']);
SELECT pg_temp.project_table('breakdown_categories', ARRAY['breakdown.write'], ARRAY['breakdown.write'], ARRAY['breakdown.write']);
SELECT pg_temp.project_table('breakdown_dismissals', ARRAY['breakdown.write'], ARRAY['breakdown.write'], ARRAY['breakdown.write']);
SELECT pg_temp.project_table('shots', ARRAY['shots.write'], ARRAY['shots.write'], ARRAY['shots.write']);
SELECT pg_temp.project_table('project_locations', ARRAY['locations.write'], ARRAY['locations.write'], ARRAY['locations.write']);

-- Derived rows: the trigger writes them, not the person.
ALTER FUNCTION internal.scenes_link_place_and_day() SECURITY DEFINER;
ALTER FUNCTION internal.project_locations_link_scenes() SECURITY DEFINER;
ALTER FUNCTION internal.shoot_days_date_to_call_sheet() SECURITY DEFINER;
ALTER FUNCTION internal.call_sheets_link_day() SECURITY DEFINER;
ALTER FUNCTION internal.calls_link_character() SECURITY DEFINER;
ALTER FUNCTION internal.castings_link_character() SECURITY DEFINER;
ALTER FUNCTION internal.casting_auditions_link_character() SECURITY DEFINER;
ALTER FUNCTION internal.casting_candidates_link_character() SECURITY DEFINER;
ALTER FUNCTION internal.casting_history_link_character() SECURITY DEFINER;
ALTER FUNCTION internal.casting_notes_link_character() SECURITY DEFINER;
ALTER FUNCTION internal.production_records_unlink_scene() SECURITY DEFINER;
REVOKE ALL ON FUNCTION internal.scenes_link_place_and_day(), internal.project_locations_link_scenes(),
  internal.shoot_days_date_to_call_sheet(), internal.call_sheets_link_day(), internal.calls_link_character(),
  internal.castings_link_character(), internal.casting_auditions_link_character(), internal.casting_candidates_link_character(),
  internal.casting_history_link_character(), internal.casting_notes_link_character(), internal.production_records_unlink_scene()
  FROM PUBLIC, anon, authenticated;

-- The helpers above are for this file only (one session runs every migration).
DROP FUNCTION pg_temp.drop_policies(text);
DROP FUNCTION pg_temp.project_table(text, text[], text[], text[]);
