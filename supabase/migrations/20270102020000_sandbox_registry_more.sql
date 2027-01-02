-- More of the project through sandboxes (BACKLOG 3.88, slice 14; build pack 14-17, gate 1, in the owner's per-tool shape
-- of 2026-12-26). Four more tools with their tables: scenes (a scene's note and colour), the schedule (shoot days), the
-- breakdown (its elements) and the Library (notes and links, boards and their cards). Each column is registered only
-- where a person may already write it, and never one that publishes, assigns a person, moves money, or belongs to the
-- script engine's numbering. The registry gains which operations a table takes, whether its changes always wait for a
-- person, whether its rows are seen row by row (its values are held back from reviewers), fixed value lists and words.
-- Three bodies are replaced with one change each: staging checks the operation and the value lists; an agent's apply
-- always waits for review on shoot days and on links that say where a thing came from; applying names a row's CHECK
-- and foreign-key refusals. Adds only: no row of project data changes and nothing is dropped.

ALTER TABLE internal.api_tables
  ADD COLUMN ops text[] NOT NULL DEFAULT ARRAY['insert', 'update', 'delete']
    CHECK (ops <@ ARRAY['insert', 'update', 'delete'] AND cardinality(ops) >= 1),
  ADD COLUMN always_review boolean NOT NULL DEFAULT false,
  ADD COLUMN row_scoped boolean NOT NULL DEFAULT false,
  ADD COLUMN label text CHECK (label IS NULL OR char_length(label) <= 40);
ALTER TABLE internal.api_columns
  ADD COLUMN allowed text[],
  ADD COLUMN label text CHECK (label IS NULL OR char_length(label) <= 40);

UPDATE internal.api_tables SET label = 'thing' WHERE table_name = 'project_items';
UPDATE internal.api_tables SET label = 'link', ops = ARRAY['insert', 'delete'] WHERE table_name = 'links';

INSERT INTO internal.sandbox_tools (tool, label) VALUES
  ('scenes', 'Scenes'), ('schedule', 'Shoot days'), ('breakdown', 'Breakdown'), ('library', 'Library and boards');

INSERT INTO internal.api_tables (table_name, tool, read_scope, write_scope, ops, always_review, row_scoped, label) VALUES
  ('scenes',             'scenes',    'script.read',    'script.write',    ARRAY['update'],                     false, false, 'scene'),
  ('shoot_days',         'schedule',  'schedule.read',  'schedule.write',  ARRAY['insert', 'update'],           true,  false, 'shoot day'),
  ('breakdown_elements', 'breakdown', 'breakdown.read', 'breakdown.write', ARRAY['insert', 'update', 'delete'], false, false, 'breakdown element'),
  ('media',              'library',   'library.read',   'library.write',   ARRAY['insert', 'update'],           false, true,  'Library item'),
  ('mood_boards',        'library',   'library.read',   'library.write',   ARRAY['insert', 'update'],           false, true,  'board'),
  ('mood_board_items',   'library',   'library.read',   'library.write',   ARRAY['insert', 'update', 'delete'], false, true,  'board card');

INSERT INTO internal.api_columns (table_name, column_name, insertable, updatable, allowed, label) VALUES
  ('scenes', 'note', false, true, NULL, 'note'),
  ('scenes', 'color', false, true, NULL, 'colour'),
  ('shoot_days', 'day_number', true, false, NULL, 'day number'),
  ('shoot_days', 'shoot_date', true, true, NULL, 'date'),
  ('breakdown_elements', 'category_id', true, true, NULL, 'category'),
  ('breakdown_elements', 'name', true, true, NULL, 'name'),
  ('breakdown_elements', 'notes', true, true, NULL, 'notes'),
  ('breakdown_elements', 'status', true, true, ARRAY['needed', 'sourcing', 'ready'], 'status'),
  ('media', 'kind', true, false, ARRAY['link', 'note'], 'kind'),
  ('media', 'title', true, true, NULL, 'title'),
  ('media', 'notes', true, true, NULL, 'notes'),
  ('media', 'external_url', true, false, NULL, 'link'),
  ('media', 'board', true, true, NULL, 'group'),
  ('mood_boards', 'name', true, true, NULL, 'name'),
  ('mood_boards', 'template', true, false, ARRAY['free', 'character', 'location', 'tone', 'colour'], 'kind of board'),
  ('mood_boards', 'parent_board_id', true, false, NULL, 'branched from board'),
  ('mood_boards', 'origin_entity_id', true, false, NULL, 'branched from'),
  ('mood_boards', 'folded_at', false, true, NULL, 'folded'),
  ('mood_board_items', 'board_id', true, false, NULL, 'board'),
  ('mood_board_items', 'media_id', true, false, NULL, 'Library item'),
  ('mood_board_items', 'entity_id', true, false, NULL, 'thing'),
  ('mood_board_items', 'note', true, true, NULL, 'note'),
  ('mood_board_items', 'group_id', true, true, NULL, 'frame'),
  ('mood_board_items', 'x', true, true, NULL, 'position'),
  ('mood_board_items', 'y', true, true, NULL, 'position'),
  ('mood_board_items', 'w', true, true, NULL, 'size'),
  ('mood_board_items', 'z', true, true, NULL, 'order');
UPDATE internal.api_columns SET label = 'kind' WHERE table_name = 'project_items' AND column_name = 'kind';
UPDATE internal.api_columns SET label = 'label' WHERE table_name = 'project_items' AND column_name = 'label';
UPDATE internal.api_columns SET label = 'fields' WHERE table_name = 'project_items' AND column_name = 'fields';
UPDATE internal.api_columns SET label = 'order' WHERE table_name = 'project_items' AND column_name = 'sort_order';
UPDATE internal.api_columns SET label = 'from' WHERE table_name = 'links' AND column_name = 'from_entity';
UPDATE internal.api_columns SET label = 'to' WHERE table_name = 'links' AND column_name = 'to_entity';
UPDATE internal.api_columns SET label = 'kind' WHERE table_name = 'links' AND column_name = 'kind';

-- The registry, read-only, for the routes, the MCP server and the review list: tables, tools, flags and column words
-- only. Signed-in callers only; nothing in it is project data.
CREATE FUNCTION public.api_registry() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'table', t.table_name, 'tool', t.tool, 'label', t.label, 'read_scope', t.read_scope, 'write_scope', t.write_scope,
    'ops', to_jsonb(t.ops), 'always_review', t.always_review, 'row_scoped', t.row_scoped, 'propose_only', t.propose_only,
    'columns', (select coalesce(jsonb_agg(jsonb_build_object(
                  'name', c.column_name, 'label', c.label, 'insertable', c.insertable, 'updatable', c.updatable,
                  'allowed', to_jsonb(c.allowed)) order by c.column_name), '[]'::jsonb)
                from internal.api_columns c where c.table_name = t.table_name))
    order by t.table_name), '[]'::jsonb)
  from internal.api_tables t
  where (select auth.uid()) is not null
$$;
REVOKE ALL ON FUNCTION public.api_registry() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.api_registry() TO authenticated;

-- Staging: the table must take the operation, and a column with a value list takes only those values (bad_value).
CREATE OR REPLACE FUNCTION public.sandbox_stage(p_sandbox uuid, p_changes jsonb) RETURNS SETOF public.sandbox_changes
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
declare
  s public.sandboxes := internal.sandbox_load(p_sandbox);
  caps jsonb := internal.sandbox_caps();
  c jsonb;
  a internal.api_tables;
  v_op text;
  v_row uuid;
  v_base bigint;
  v_patch jsonb;
  v_read jsonb;
  prev public.sandbox_changes;
  out_id bigint;
  touched bigint[] := '{}';
  allowed text[];
begin
  select * into s from public.sandboxes x where x.id = s.id for update;
  if s.state <> 'open' then raise exception 'bad_state' using errcode = 'P0001'; end if;
  if p_changes is null or jsonb_typeof(p_changes) <> 'array' then raise exception 'bad_op' using errcode = 'P0001'; end if;
  if jsonb_array_length(p_changes) = 0 then raise exception 'bad_op' using errcode = 'P0001'; end if;
  if jsonb_array_length(p_changes) > (caps->>'per_call')::int then raise exception 'too_many_changes' using errcode = 'P0001'; end if;
  for c in select * from jsonb_array_elements(p_changes) loop
    if jsonb_typeof(c) <> 'object' then raise exception 'bad_op' using errcode = 'P0001'; end if;
    select * into a from internal.api_tables x where x.table_name = c->>'table';
    if a.table_name is null or not (a.tool = any(s.tools)) then raise exception 'bad_table' using errcode = 'P0001'; end if;
    if not internal.agent_may(s.project_id, a.write_scope) then raise exception 'missing_scope' using errcode = '42501'; end if;
    v_op := c->>'op';
    if v_op is null or v_op not in ('insert', 'update', 'delete') or a.propose_only or not (v_op = any(a.ops)) then
      raise exception 'bad_op' using errcode = 'P0001';
    end if;
    begin v_row := (c->>'row_id')::uuid; exception when others then v_row := null; end;
    if v_row is null then raise exception 'bad_op' using errcode = 'P0001'; end if;
    v_patch := coalesce(c->'patch', '{}'::jsonb);
    if jsonb_typeof(v_patch) is distinct from 'object' then raise exception 'bad_column' using errcode = 'P0001'; end if;
    if v_op = 'delete' and v_patch <> '{}'::jsonb then raise exception 'bad_column' using errcode = 'P0001'; end if;
    select coalesce(array_agg(col.column_name), '{}') into allowed from internal.api_columns col
     where col.table_name = a.table_name and (case v_op when 'insert' then col.insertable else col.updatable end);
    if v_op <> 'delete' and (v_patch = '{}'::jsonb or exists (select 1 from jsonb_object_keys(v_patch) k where not (k = any(allowed)))) then
      raise exception 'bad_column' using errcode = 'P0001';
    end if;
    -- A column with a fixed set of values takes only one of them (the same list as its CHECK constraint).
    if exists (select 1 from jsonb_each(v_patch) e join internal.api_columns col
                 on col.table_name = a.table_name and col.column_name = e.key and col.allowed is not null
                where jsonb_typeof(e.value) <> 'string' or not ((e.value #>> '{}') = any(col.allowed))) then
      raise exception 'bad_value' using errcode = 'P0001';
    end if;
    if v_op = 'insert' then v_base := null;
    else
      begin v_base := (c->>'base_event')::bigint; exception when others then v_base := null; end;
      if v_base is null or v_base < 0 then raise exception 'bad_op' using errcode = 'P0001'; end if;
      -- A version the row has not reached yet was never read: refused, so a made-up version cannot skip the check.
      if v_base > coalesce((select h.event_id from internal.row_heads h where h.table_name = a.table_name and h.row_id = v_row), 0) then
        raise exception 'bad_version' using errcode = 'P0001';
      end if;
    end if;
    -- The values read, kept only for the columns this change patches.
    v_read := case when v_op = 'update' and jsonb_typeof(c->'base') = 'object' then
      (select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) from jsonb_each(c->'base') e where v_patch ? e.key) end;

    select * into prev from public.sandbox_changes x
     where x.sandbox_id = s.id and x.table_name = a.table_name and x.row_id = v_row for update;
    if prev.id is null then
      insert into public.sandbox_changes (sandbox_id, table_name, row_id, op, base_event, base, patch)
      values (s.id, a.table_name, v_row, v_op, v_base, v_read, v_patch)
      returning id into out_id;
    elsif prev.status = 'conflict' and prev.op <> 'insert' and v_op <> 'insert' then
      -- Staged again after a conflict: the new read replaces the old one whole (the caller restages what it means).
      update public.sandbox_changes
         set op = v_op, patch = v_patch, base_event = v_base, base = v_read, status = 'staged', conflict = null
       where id = prev.id returning id into out_id;
    elsif prev.op = 'insert' and v_op = 'update' then
      -- Only columns that may be inserted fold into a staged insert.
      if exists (select 1 from jsonb_object_keys(v_patch) k where not exists (
        select 1 from internal.api_columns col where col.table_name = a.table_name and col.column_name = k and col.insertable)) then
        raise exception 'bad_column' using errcode = 'P0001';
      end if;
      update public.sandbox_changes set patch = prev.patch || v_patch, status = 'staged', conflict = null
       where id = prev.id returning id into out_id;
    elsif prev.op = 'insert' and v_op = 'delete' then
      delete from public.sandbox_changes where id = prev.id;
      out_id := null;
    elsif prev.op = 'update' and v_op = 'update' then
      update public.sandbox_changes
         set patch = prev.patch || v_patch, base_event = least(prev.base_event, v_base),
             base = nullif(coalesce(v_read, '{}'::jsonb) || coalesce(prev.base, '{}'::jsonb), '{}'::jsonb)
       where id = prev.id returning id into out_id;
    elsif prev.op = 'update' and v_op = 'delete' then
      update public.sandbox_changes set op = 'delete', patch = '{}'::jsonb, base = null, base_event = least(prev.base_event, v_base)
       where id = prev.id returning id into out_id;
    else
      raise exception 'bad_op' using errcode = 'P0001';
    end if;
    if out_id is not null then touched := touched || out_id; end if;
  end loop;

  -- The caps on staged changes: per tool, under the sandbox's whole.
  if (select count(*) from public.sandbox_changes x where x.sandbox_id = s.id) > (caps->>'project_changes')::int
     or exists (select 1 from internal.sandbox_tools st where st.tool = any(s.tools) and (
          select count(*) from public.sandbox_changes x join internal.api_tables y on y.table_name = x.table_name
           where x.sandbox_id = s.id and y.tool = st.tool) > st.change_cap) then
    raise exception 'too_many_changes' using errcode = 'P0001';
  end if;
  update public.sandboxes set expires_at = now() + interval '14 days' where id = s.id;
  return query select * from public.sandbox_changes x where x.id = any(touched) order by x.id;
end $$;

-- An agent's apply: as before, and never directly for a table whose changes always wait for a person, or for a link that
-- says where a thing came from.
CREATE OR REPLACE FUNCTION internal.sandbox_may_apply(p_sandbox uuid) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
declare s public.sandboxes := internal.sandbox_load(p_sandbox, true); ag uuid := internal.current_agent();
begin
  if ag is null then return true; end if;
  return not exists (select 1 from public.sandbox_changes c where c.sandbox_id = s.id and c.op in ('delete', 'propose'))
     -- Some changes always wait for a person: a table marked so (shoot days), and a link that says where a thing came from.
     and not exists (select 1 from public.sandbox_changes c join internal.api_tables t on t.table_name = c.table_name
                      where c.sandbox_id = s.id and t.always_review)
     and not exists (select 1 from public.sandbox_changes c
                      where c.sandbox_id = s.id and c.table_name = 'links' and c.op = 'insert'
                        and c.patch->>'kind' in ('derived_from', 'informed_by', 'constrained_by', 'released_as'))
     and not exists (
       select 1 from public.sandbox_changes c join internal.api_tables t on t.table_name = c.table_name
        where c.sandbox_id = s.id
          and not exists (select 1 from public.agent_grants g
                           where g.agent_id = ag and g.project_id = s.project_id and g.scope = t.write_scope
                             and g.apply_mode = 'direct'));
end $$;

-- Applying: a row's own CHECK or NOT NULL refusal is `invalid`, a foreign key to nothing (or another project's row) is
-- `missing_target`; the rest as before.
CREATE OR REPLACE FUNCTION sandbox_rt.apply(p_sandbox uuid, p_source text) RETURNS jsonb
LANGUAGE plpgsql SET search_path TO '' AS $$
declare
  s public.sandboxes;
  checked jsonb := sandbox_rt.check(p_sandbox);
  item jsonb;
  ch public.sandbox_changes;
  cols text;
  rcols text;
  cur jsonb;
  new_id uuid;
  n integer;
  failing bigint;
  fail_kind text;
  conflicts jsonb := '[]'::jsonb;
  applied jsonb := '[]'::jsonb;
  marks jsonb := '[]'::jsonb;
begin
  select * into s from public.sandboxes x where x.id = p_sandbox;
  perform set_config('cavern.sandbox', s.id::text, true);
  if p_source in ('api', 'mcp') then perform set_config('cavern.source', p_source, true); end if;   -- else logged as 'ui'
  perform set_config('cavern.request', gen_random_uuid()::text, true);

  for item in select * from jsonb_array_elements(checked) loop
    if item->>'status' = 'conflict' then
      select * into ch from public.sandbox_changes c where c.id = (item->>'change_id')::bigint;
      cur := null;
      begin
        execute format('select to_jsonb(t) from public.%I t where t.id = $1 and t.project_id = $2', item->>'table')
          into cur using ch.row_id, s.project_id;
      exception when others then cur := null;
      end;
      conflicts := conflicts || jsonb_build_array(jsonb_build_object(
        'change_id', ch.id, 'table', ch.table_name, 'row_id', ch.row_id, 'kind', item->>'kind',
        'columns', (select coalesce(jsonb_agg(jsonb_build_object('name', k, 'base', ch.base->k, 'current', cur->k,
                                                                  'yours', ch.patch->k) order by k), '[]'::jsonb)
                      from jsonb_array_elements_text(item->'columns') k)));
    end if;
  end loop;
  if jsonb_array_length(conflicts) > 0 then
    select coalesce(jsonb_agg(jsonb_build_object('change_id', x->'change_id', 'status', 'conflict', 'conflict', x)), '[]'::jsonb)
      into marks from jsonb_array_elements(conflicts) x;
    perform sandbox_rt.mark(s.id, marks, null);
    return jsonb_build_object('ok', false, 'sandbox_id', s.id, 'conflicts', conflicts);
  end if;

  begin
    for item in select * from jsonb_array_elements(checked) loop
      failing := (item->>'change_id')::bigint;
      select * into ch from public.sandbox_changes c where c.id = failing;
      select string_agg(format('%I', k), ', ' order by k), string_agg(format('r.%I', k), ', ' order by k)
        into cols, rcols from jsonb_array_elements_text(item->'keys') k;
      new_id := null;
      if ch.op = 'insert' then
        execute format('insert into public.%I (project_id, %s) select $2, %s from jsonb_populate_record(null::public.%I, $1) r returning id',
                       ch.table_name, cols, rcols, ch.table_name)
          into new_id using ch.patch, s.project_id;
        get diagnostics n = row_count;
      elsif ch.op = 'update' then
        execute format('update public.%I as t set (%s) = (select %s from jsonb_populate_record(null::public.%I, $1) r) where t.id = $2 and t.project_id = $3',
                       ch.table_name, cols, rcols, ch.table_name)
          using ch.patch, ch.row_id, s.project_id;
        get diagnostics n = row_count;
      elsif ch.op = 'delete' then
        execute format('delete from public.%I t where t.id = $1 and t.project_id = $2', ch.table_name)
          using ch.row_id, s.project_id;
        get diagnostics n = row_count;
      else
        raise exception 'not_permitted' using errcode = 'P0001';
      end if;
      if n <> 1 then raise exception 'not_permitted' using errcode = 'P0001'; end if;
      applied := applied || jsonb_build_array(jsonb_build_object(
        'change_id', ch.id, 'table', ch.table_name, 'op', ch.op, 'row_id', coalesce(new_id, ch.row_id)));
      marks := marks || jsonb_build_array(jsonb_build_object('change_id', ch.id, 'status', 'applied'));
    end loop;
  exception
    when unique_violation then fail_kind := 'duplicate';
    when check_violation or not_null_violation then fail_kind := 'invalid';
    when foreign_key_violation then fail_kind := 'missing_target';
    when deadlock_detected or serialization_failure or lock_not_available then fail_kind := 'busy';
    when others then fail_kind := 'not_permitted';
  end;
  if fail_kind is not null then
    select * into ch from public.sandbox_changes c where c.id = failing;
    conflicts := jsonb_build_array(jsonb_build_object('change_id', ch.id, 'table', ch.table_name, 'row_id', ch.row_id,
                                                      'kind', fail_kind, 'columns', '[]'::jsonb));
    perform sandbox_rt.mark(s.id, jsonb_build_array(jsonb_build_object(
      'change_id', ch.id, 'status', 'conflict', 'conflict', conflicts->0)), null);
    return jsonb_build_object('ok', false, 'sandbox_id', s.id, 'conflicts', conflicts);
  end if;
  return jsonb_build_object('ok', true, 'sandbox_id', s.id, 'state', 'merged', 'applied', applied,
                            'cursor', sandbox_rt.mark(s.id, marks, 'merged'));
end $$;
