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

-- Only a writer changes what the script makes of a scene (its place in the script, its heading, whether it still exists): the
-- breakdown and the schedule edit the same row for their own columns, so the policy lets them update and this guard keeps them
-- to those columns.
CREATE FUNCTION internal.scenes_script_columns_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  if (new.script_id, new.ordinal, new.scene_number, new.heading, new.title, new.removed_at, new.time_of_day, new.est_duration, new.project_id)
     is distinct from
     (old.script_id, old.ordinal, old.scene_number, old.heading, old.title, old.removed_at, old.time_of_day, old.est_duration, old.project_id) then
    perform internal.require_capability(old.project_id, 'script.write');
  end if;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.scenes_script_columns_guard() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER scenes_script_columns_guard BEFORE UPDATE ON public.scenes FOR EACH ROW EXECUTE FUNCTION internal.scenes_script_columns_guard();

CREATE OR REPLACE FUNCTION public.sync_script_scenes(p_script_id uuid, p_base_ids uuid[], p_scenes jsonb)
 RETURNS uuid[]
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_project uuid;
  v_current uuid[];
  v_ids uuid[];
  v_scene jsonb;
  v_pos bigint;
  v_heading text;
  v_names text[];
  v_linked text[];
begin
  if jsonb_typeof(p_scenes) <> 'array' or jsonb_array_length(p_scenes) > 2000 then
    raise exception 'p_scenes must be an array of at most 2000 scenes' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('scene_index:' || p_script_id::text, 0));

  select s.project_id into v_project from public.scripts s where s.id = p_script_id;
  if not found then
    raise exception 'Script not found' using errcode = 'P0002';
  end if;
  if v_project is null then
    raise exception 'Script is not part of a project' using errcode = '22023';
  end if;
  -- The projects row policy is the same rule as internal.can_access_project
  -- (which this invoker-rights function can't call: no USAGE on internal).
  if not exists (select 1 from public.projects p where p.id = v_project) then
    raise exception 'No access to this project' using errcode = '42501';
  end if;
  -- Only a writer re-indexes the script's scenes: an empty plan would otherwise let anyone who may edit a scene remove them all.
  if not ('script.write' = any (public.my_capabilities(v_project))) then
    raise exception 'That needs “Write the script and story”' using errcode = '42501', hint = 'capability:script.write';
  end if;

  select coalesce(array_agg(sc.id order by sc.ordinal), '{}') into v_current
  from public.scenes sc where sc.script_id = p_script_id and sc.removed_at is null;
  if v_current <> coalesce(p_base_ids, '{}') then
    raise exception 'The scene index changed since it was read' using errcode = '40001';
  end if;

  select coalesce(array_agg((e->>'id')::uuid order by i), '{}') into v_ids
  from jsonb_array_elements(p_scenes) with ordinality as t(e, i);
  if (select count(distinct x) from unnest(v_ids) x) <> cardinality(v_ids) then
    raise exception 'Duplicate scene id in plan' using errcode = '22023';
  end if;
  if exists (select 1 from public.scenes sc where sc.id = any(v_ids) and sc.script_id is distinct from p_script_id) then
    raise exception 'Plan references a scene from another script' using errcode = '22023';
  end if;

  update public.scenes sc set removed_at = now()
  where sc.script_id = p_script_id and sc.removed_at is null and not (sc.id = any(v_ids));

  for v_scene, v_pos in select e, i from jsonb_array_elements(p_scenes) with ordinality as t(e, i) loop
    v_heading := left(coalesce(nullif(btrim(v_scene->>'heading'), ''), 'Scene ' || v_pos), 300);
    insert into public.scenes as sc (id, project_id, script_id, scene_number, ordinal, heading, title,
                                     location, time_of_day, est_duration, removed_at)
    values ((v_scene->>'id')::uuid, v_project, p_script_id, v_pos, v_pos - 1, v_heading, left(v_heading, 200),
            nullif(v_scene->>'location', ''), coalesce(nullif(v_scene->>'time_of_day', ''), 'DAY'),
            nullif(v_scene->>'est_duration', ''), null)
    on conflict (id) do update set
      scene_number = excluded.scene_number, ordinal = excluded.ordinal, heading = excluded.heading,
      title = excluded.title, location = excluded.location, time_of_day = excluded.time_of_day,
      est_duration = excluded.est_duration,
      removed_at = null
    where (sc.scene_number, sc.ordinal, sc.heading, sc.title, sc.location, sc.time_of_day,
           sc.est_duration, sc.removed_at)
          is distinct from
          (excluded.scene_number, excluded.ordinal, excluded.heading, excluded.title, excluded.location,
           excluded.time_of_day, excluded.est_duration, null::timestamptz);

    -- The scene's cast: the script's cue becomes links (and characters, if new). Only when the set of names changed.
    select coalesce(array_agg(distinct n), '{}') into v_names
    from (select upper(btrim(x)) as n from unnest(string_to_array(coalesce(v_scene->>'cast_list', ''), ',')) x) q
    where n <> '' and char_length(n) <= 200;

    select coalesce(array_agg(c.name), '{}') into v_linked
    from public.scene_characters sc2 join public.characters c on c.id = sc2.character_id
    where sc2.scene_id = (v_scene->>'id')::uuid;

    if not (v_names <@ v_linked and v_linked <@ v_names) then
      insert into public.characters (project_id, name)
      select v_project, unnest(v_names)
      on conflict (project_id, name) do nothing;

      delete from public.scene_characters sc2
      where sc2.scene_id = (v_scene->>'id')::uuid
        and not exists (select 1 from public.characters c where c.id = sc2.character_id and c.name = any (v_names));

      insert into public.scene_characters (scene_id, character_id, project_id)
      select (v_scene->>'id')::uuid, c.id, v_project from public.characters c
      where c.project_id = v_project and c.name = any (v_names)
      on conflict do nothing;
    end if;
  end loop;

  return v_ids;
end;
$function$;
