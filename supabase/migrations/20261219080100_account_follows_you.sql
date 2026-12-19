-- Things that should follow a person from device to device (owner, 2026-12-12: "things feel like they should sync across
-- all devices"). The audit and what stays on the device: .cavern-intelligence/conventions.md §4.
--
-- 1. set_my_ui_prefs takes the account copies of what was kept per device: which island states are on, the editor's breakdown
--    mode, the tool kept beside each project, the answered "Two panes" offers, the phase each project was last seen in. It
--    keeps every key 20261213120000 accepts (`guidance` and the Caps `keymap` among them), and the island's dials that came
--    with 3.78 (near, hints, trigger, dot, dotIdle).
-- 2. script_metadata gains two per-script lists that were kept on one device:
--    - warning_dismissals: character warnings marked "on purpose", shared by everyone who writes the script (a co-writer is
--      not nagged about a spelling the other already settled);
--    - scene_marks: a personal script's scene notes, colours and table-read times, keyed by heading ({ notes, colors, reads }).
--      A project script keeps these on public.scenes, as before.
--    Both follow script_metadata's existing policies (internal.can_access_script).

ALTER TABLE public.script_metadata
  ADD COLUMN warning_dismissals jsonb DEFAULT '[]'::jsonb NOT NULL
    CONSTRAINT script_metadata_warning_dismissals_check CHECK (
      jsonb_typeof(warning_dismissals) = 'array'
      AND jsonb_array_length(warning_dismissals) <= 500
      AND pg_column_size(warning_dismissals) < 32768
    ),
  ADD COLUMN scene_marks jsonb DEFAULT '{}'::jsonb NOT NULL
    CONSTRAINT script_metadata_scene_marks_check CHECK (
      jsonb_typeof(scene_marks) = 'object'
      AND pg_column_size(scene_marks) < 65536
    );

CREATE OR REPLACE FUNCTION public.set_my_ui_prefs(p_patch jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := (select auth.uid());
  k text;
  v jsonb;
  clean jsonb := '{}'::jsonb;
  out jsonb;
begin
  if uid is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' then
    raise exception 'Preferences must be an object' using errcode = '22023';
  end if;
  for k, v in select * from jsonb_each(p_patch) loop
    if k = 'show_all_tools' then
      if jsonb_typeof(v) <> 'boolean' then raise exception 'show_all_tools is true or false' using errcode = '22023'; end if;
    elsif k in ('seen_tools', 'dismissed') then
      if jsonb_typeof(v) <> 'array'
         or jsonb_array_length(v) > 200
         or exists (select 1 from jsonb_array_elements(v) e where jsonb_typeof(e) <> 'string' or char_length(e #>> '{}') not between 1 and 80) then
        raise exception '% is a short list of names', k using errcode = '22023';
      end if;
    elsif k = 'guide' then
      -- null forgets the answers; otherwise the whole object is replaced.
      if jsonb_typeof(v) <> 'null' then
        if jsonb_typeof(v) <> 'object'
           or exists (select 1 from jsonb_object_keys(v) g where g not in ('hours', 'experience', 'team', 'depth')) then
          raise exception 'guide holds hours, experience, team and depth' using errcode = '22023';
        end if;
        if v ? 'hours' then
          if jsonb_typeof(v -> 'hours') <> 'number' then
            raise exception 'guide hours is a whole number from 1 to 80' using errcode = '22023';
          end if;
          if (v ->> 'hours')::numeric not between 1 and 80 or (v ->> 'hours')::numeric % 1 <> 0 then
            raise exception 'guide hours is a whole number from 1 to 80' using errcode = '22023';
          end if;
        end if;
        if v ? 'experience' and (jsonb_typeof(v -> 'experience') <> 'string' or v ->> 'experience' not in ('first', 'some', 'seasoned')) then
          raise exception 'guide experience is first, some or seasoned' using errcode = '22023';
        end if;
        if v ? 'team' and (jsonb_typeof(v -> 'team') <> 'string' or v ->> 'team' not in ('solo', 'small', 'crew')) then
          raise exception 'guide team is solo, small or crew' using errcode = '22023';
        end if;
        if v ? 'depth' and (jsonb_typeof(v -> 'depth') <> 'string' or v ->> 'depth' not in ('walkthrough', 'tips', 'light')) then
          raise exception 'guide depth is walkthrough, tips or light' using errcode = '22023';
        end if;
      end if;
    elsif k = 'theme' then
      -- A preset by name ("paper", "system"), or custom colours; and, over either, the frosted mode.
      if jsonb_typeof(v) <> 'object'
         or exists (select 1 from jsonb_object_keys(v) t where t not in ('id', 'bg', 'accent', 'frosted'))
         or jsonb_typeof(v -> 'id') is distinct from 'string'
         or (v ->> 'id') !~ '^[a-z]{2,20}$' then
        raise exception 'theme is an id, and colours for a custom theme' using errcode = '22023';
      end if;
      if v ? 'frosted' and jsonb_typeof(v -> 'frosted') <> 'boolean' then
        raise exception 'frosted is true or false' using errcode = '22023';
      end if;
      if v ->> 'id' = 'custom' then
        if coalesce(v ->> 'bg', '') !~ '^#[0-9a-fA-F]{6}$' or coalesce(v ->> 'accent', '') !~ '^#[0-9a-fA-F]{6}$' then
          raise exception 'a custom theme needs bg and accent as #rrggbb' using errcode = '22023';
        end if;
      elsif v ? 'bg' or v ? 'accent' then
        raise exception 'only a custom theme has colours' using errcode = '22023';
      end if;
    elsif k = 'places' then
      -- { phone: { path, label, at, project? } | null, desktop: … } — the whole object is replaced.
      if jsonb_typeof(v) <> 'object'
         or exists (select 1 from jsonb_object_keys(v) d where d not in ('phone', 'desktop')) then
        raise exception 'places holds phone and desktop' using errcode = '22023';
      end if;
      if exists (
        select 1 from jsonb_each(v) d
        where jsonb_typeof(d.value) <> 'null' and (
          jsonb_typeof(d.value) <> 'object'
          or exists (select 1 from jsonb_object_keys(d.value) f where f not in ('path', 'label', 'at', 'project'))
          or jsonb_typeof(d.value -> 'path') is distinct from 'string'
          or char_length(d.value ->> 'path') > 300
          or (d.value ->> 'path') !~ '^/([A-Za-z0-9_?=&%.,:+~-][A-Za-z0-9/_?=&%.,:+~-]*)?$'
          or jsonb_typeof(d.value -> 'label') is distinct from 'string'
          or char_length(d.value ->> 'label') not between 1 and 120
          or jsonb_typeof(d.value -> 'at') is distinct from 'string'
          or (d.value ->> 'at') !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?Z$'
          or (d.value ? 'project' and jsonb_typeof(d.value -> 'project') <> 'null' and (
            jsonb_typeof(d.value -> 'project') <> 'string'
            or (d.value ->> 'project') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'))
        )
      ) then
        raise exception 'a place is a path in the suite, a short label and when' using errcode = '22023';
      end if;
    elsif k = 'guidance' then
      -- { off, mutedProjects }: guidance off everywhere, and the projects whose pushes are muted (lib/guides/guidance).
      if jsonb_typeof(v) <> 'object'
         or exists (select 1 from jsonb_object_keys(v) g where g not in ('off', 'mutedProjects'))
         or (v ? 'off' and jsonb_typeof(v -> 'off') <> 'boolean')
         or (v ? 'mutedProjects' and (
              jsonb_typeof(v -> 'mutedProjects') <> 'array'
              or jsonb_array_length(v -> 'mutedProjects') > 200
              or exists (select 1 from jsonb_array_elements(v -> 'mutedProjects') e
                          where jsonb_typeof(e) <> 'string' or (e #>> '{}') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'))) then
        raise exception 'guidance is off and a list of muted projects' using errcode = '22023';
      end if;
    elsif k = 'island' then
      -- Which of the island's states are on and how it behaves (lib/island/prefs): the states live, context, activity,
      -- caps and typing and the dials near and hints, each true or false; trigger hover / intent / click; dot dot / slim /
      -- stay; dotIdle 2.5 / 6 / focus.
      if jsonb_typeof(v) <> 'object'
         or exists (
           select 1 from jsonb_each(v) i
           where case
             when i.key in ('live', 'context', 'activity', 'caps', 'typing', 'near', 'hints') then jsonb_typeof(i.value) <> 'boolean'
             when i.key = 'trigger' then (i.value #>> '{}') is distinct from 'hover' and (i.value #>> '{}') is distinct from 'intent' and (i.value #>> '{}') is distinct from 'click' or jsonb_typeof(i.value) <> 'string'
             when i.key = 'dot' then (i.value #>> '{}') is distinct from 'dot' and (i.value #>> '{}') is distinct from 'slim' and (i.value #>> '{}') is distinct from 'stay' or jsonb_typeof(i.value) <> 'string'
             when i.key = 'dotIdle' then (i.value #>> '{}') is distinct from '2.5' and (i.value #>> '{}') is distinct from '6' and (i.value #>> '{}') is distinct from 'focus' or jsonb_typeof(i.value) <> 'string'
             else true
           end) then
        raise exception 'island holds its states and dials, each a known value' using errcode = '22023';
      end if;
    elsif k = 'keymap' then
      -- Caps-layer rebinding (lib/island/keymap), as 20261213120000 has it.
      if jsonb_typeof(v) <> 'object'
         or exists (select 1 from jsonb_object_keys(v) g where g not in ('apps', 'verbs', 'island'))
         or exists (
           select 1 from jsonb_each(v) section
           where jsonb_typeof(section.value) <> 'object'
              or exists (select 1 from jsonb_each(section.value) e
                         where jsonb_typeof(e.value) <> 'string'
                            or char_length(e.key) not between 1 and 40
                            or char_length(e.value #>> '{}') not between 1 and 12)) then
        raise exception 'keymap holds apps, verbs and island, each a name-to-key map' using errcode = '22023';
      end if;
    elsif k = 'breakdown_mode' then
      if jsonb_typeof(v) <> 'boolean' then raise exception 'breakdown_mode is true or false' using errcode = '22023'; end if;
    elsif k = 'pairs' then
      -- The tool kept beside each project (lib/split/pair), newest first: [{ project, path }].
      if jsonb_typeof(v) <> 'array'
         or jsonb_array_length(v) > 25
         or exists (
           select 1 from jsonb_array_elements(v) e
           where jsonb_typeof(e) <> 'object'
              or exists (select 1 from jsonb_object_keys(e) f where f not in ('project', 'path'))
              or jsonb_typeof(e -> 'project') is distinct from 'string'
              or (e ->> 'project') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              or jsonb_typeof(e -> 'path') is distinct from 'string'
              or char_length(e ->> 'path') > 160
              or (e ->> 'path') !~ '^/([A-Za-z0-9_?=&%.,:+~-][A-Za-z0-9/_?=&%.,:+~-]*)?$') then
        raise exception 'pairs is a short list of a project and a path in the suite' using errcode = '22023';
      end if;
    elsif k = 'pair_offers' then
      -- Projects whose "Two panes" offer was answered (lib/split/offer), newest first.
      if jsonb_typeof(v) <> 'array'
         or jsonb_array_length(v) > 60
         or exists (select 1 from jsonb_array_elements(v) e where jsonb_typeof(e) <> 'string' or (e #>> '{}') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') then
        raise exception 'pair_offers is a short list of projects' using errcode = '22023';
      end if;
    elsif k = 'seen_phases' then
      -- The phase each project was last seen in, so its unlock shows once (components/progress/PhasePanel), newest first.
      if jsonb_typeof(v) <> 'array'
         or jsonb_array_length(v) > 60
         or exists (
           select 1 from jsonb_array_elements(v) e
           where jsonb_typeof(e) <> 'object'
              or exists (select 1 from jsonb_object_keys(e) f where f not in ('project', 'phase'))
              or jsonb_typeof(e -> 'project') is distinct from 'string'
              or (e ->> 'project') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              or jsonb_typeof(e -> 'phase') is distinct from 'number'
              or (e ->> 'phase')::numeric not between 0 and 50
              or (e ->> 'phase')::numeric % 1 <> 0) then
        raise exception 'seen_phases is a short list of a project and a phase number' using errcode = '22023';
      end if;
    else
      raise exception 'Unknown preference %', k using errcode = '22023';
    end if;
    clean := clean || jsonb_build_object(k, v);
  end loop;
  update public.profiles set ui_prefs = ui_prefs || clean where id = uid returning ui_prefs into out;
  return coalesce(out, '{}'::jsonb);
end;
$function$;
