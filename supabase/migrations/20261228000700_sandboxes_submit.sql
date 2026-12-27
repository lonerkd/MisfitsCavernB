-- Sandboxes, part two (BACKLOG 3.88 slice 11b; build pack 10-13 §3.3 to 3.6): check, submit, decide. A sandbox's
-- owner submits it for review, or applies it straight away where they could make every change directly; a person who
-- shapes the project applies or rejects one that waits in review. Applying writes as the caller, under their own row
-- security and the per-table agent rules, in one transaction: a conflict or a refused row writes nothing. Also the five
-- tightenings from part one's review: caps hold under concurrent calls, unstage and abandon wait for a submit, `base` is bounded and only names patched
-- columns, two folded updates keep the earliest version, a revoked or expired agent can no longer touch its sandboxes.
-- Adds and replaces functions and adds one CHECK; drops nothing.

ALTER TABLE public.sandbox_changes ADD CONSTRAINT sandbox_changes_base_check
  CHECK (base IS NULL OR (jsonb_typeof(base) = 'object' AND octet_length(base::text) <= 65536));

-- Part one's unstage and abandon, now waiting for a submit or decide in flight and checking the state after it.
CREATE OR REPLACE FUNCTION public.sandbox_unstage(p_change bigint) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
declare sid uuid; s public.sandboxes;
begin
  select x.sandbox_id into sid from public.sandbox_changes x where x.id = p_change;
  if sid is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  s := internal.sandbox_load(sid);
  select * into s from public.sandboxes x where x.id = s.id for update;
  if s.state <> 'open' then raise exception 'bad_state' using errcode = 'P0001'; end if;
  delete from public.sandbox_changes where id = p_change;
end $$;

CREATE OR REPLACE FUNCTION public.sandbox_abandon(p_sandbox uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
declare s public.sandboxes := internal.sandbox_load(p_sandbox, true);
begin
  select * into s from public.sandboxes x where x.id = s.id for update;
  if s.state not in ('open', 'in_review') then raise exception 'bad_state' using errcode = 'P0001'; end if;
  update public.sandboxes set state = 'abandoned' where id = s.id;
end $$;

-- A sandbox for a change to it: its owner, from the same live agent (or the owner as a person, where `owner_may_act`).
CREATE OR REPLACE FUNCTION internal.sandbox_load(p_sandbox uuid, owner_may_act boolean DEFAULT false) RETURNS public.sandboxes
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
declare s public.sandboxes; ag uuid := internal.current_agent();
begin
  select * into s from public.sandboxes x where x.id = p_sandbox;
  if s.id is null or s.owner_id is distinct from (select auth.uid())
     or not internal.can_access_project(s.project_id)
     or not (s.agent_id is not distinct from ag or (owner_may_act and ag is null))
     or (ag is not null and not exists (
           select 1 from public.agents a
            where a.id = ag and a.owner_id = (select auth.uid()) and a.revoked_at is null and a.expires_at > now())) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return s;
end $$;

CREATE OR REPLACE FUNCTION public.sandbox_open(p_project uuid, p_name text, p_tools text[]) RETURNS public.sandboxes
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
declare
  me uuid := (select auth.uid());
  ag uuid := internal.current_agent();
  caps jsonb := internal.sandbox_caps();
  tools text[];
  t record;
  s public.sandboxes;
begin
  if me is null or not internal.can_access_project(p_project) then raise exception 'not_found' using errcode = 'P0002'; end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 80 then raise exception 'bad_name' using errcode = 'P0001'; end if;
  select array_agg(distinct x order by x) into tools from unnest(coalesce(p_tools, '{}'::text[])) x;
  if tools is null or cardinality(tools) > 8
     or exists (select 1 from unnest(tools) x where not exists (select 1 from internal.sandbox_tools st where st.tool = x)) then
    raise exception 'bad_tool' using errcode = 'P0001';
  end if;
  -- An agent must hold the write scope of every table of every tool it opens for.
  if ag is not null and exists (
    select 1 from internal.api_tables a where a.tool = any(tools) and not internal.agent_may(p_project, a.write_scope)) then
    raise exception 'missing_scope' using errcode = '42501';
  end if;
  -- Two opens at once count each other: one lock per person and project, one per agent.
  perform pg_advisory_xact_lock(hashtextextended('sandbox:' || me::text || ':' || p_project::text, 0));
  if ag is not null then perform pg_advisory_xact_lock(hashtextextended('sandbox-agent:' || ag::text, 0)); end if;
  -- Caps: per agent, per person per project across tools, and per tool.
  if ag is not null and (select count(*) from public.sandboxes x where x.agent_id = ag and x.state in ('open', 'in_review'))
       >= (caps->>'agent_open')::int then
    raise exception 'sandbox_limit' using errcode = 'P0001';
  end if;
  if (select count(*) from public.sandboxes x where x.owner_id = me and x.project_id = p_project and x.state in ('open', 'in_review'))
       >= (caps->>'project_open')::int then
    raise exception 'sandbox_limit' using errcode = 'P0001';
  end if;
  for t in select st.tool, st.open_cap from internal.sandbox_tools st where st.tool = any(tools) loop
    if (select count(*) from public.sandboxes x where x.owner_id = me and x.project_id = p_project
          and x.state in ('open', 'in_review') and t.tool = any(x.tools)) >= t.open_cap then
      raise exception 'sandbox_limit' using errcode = 'P0001';
    end if;
  end loop;
  insert into public.sandboxes (project_id, owner_id, agent_id, name, tools, base_event)
  values (p_project, me, ag, btrim(p_name), tools,
          coalesce((select max(e.id) from public.project_events e where e.project_id = p_project), 0))
  returning * into s;
  return s;
end $$;

-- Stage: as part one, with the sandbox row locked (two stages at once, or a stage and an abandon, take turns), `base`
-- kept to the patched columns, and two folded updates keeping the earliest version and the earliest values read.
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
    if v_op is null or v_op not in ('insert', 'update', 'delete') or a.propose_only then raise exception 'bad_op' using errcode = 'P0001'; end if;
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

-- Who may act on a sandbox at submit or decide: its owner (from the same live agent, or as a person), or a person who
-- shapes the project while it waits in review. Anything else is not found.
CREATE FUNCTION internal.sandbox_actor(p_sandbox uuid) RETURNS public.sandboxes
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
declare s public.sandboxes;
begin
  select * into s from public.sandboxes x where x.id = p_sandbox;
  if s.id is not null and s.state = 'in_review' and internal.current_agent() is null
     and internal.can_shape_project(s.project_id) then
    return s;
  end if;
  return internal.sandbox_load(p_sandbox, true);
end $$;

-- May the caller apply this sandbox without review? A person always may (their own rights decide each row); an agent
-- only when it stages no delete and holds every touched table's write scope with the apply mode 'direct'.
CREATE FUNCTION internal.sandbox_may_apply(p_sandbox uuid) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
declare s public.sandboxes := internal.sandbox_load(p_sandbox, true); ag uuid := internal.current_agent();
begin
  if ag is null then return true; end if;
  return not exists (select 1 from public.sandbox_changes c where c.sandbox_id = s.id and c.op in ('delete', 'propose'))
     and not exists (
       select 1 from public.sandbox_changes c join internal.api_tables t on t.table_name = c.table_name
        where c.sandbox_id = s.id
          and not exists (select 1 from public.agent_grants g
                           where g.agent_id = ag and g.project_id = s.project_id and g.scope = t.write_scope
                             and g.apply_mode = 'direct'));
end $$;

-- Each staged change against its row's latest event (§3.5), with the touched heads locked in (table, row) order so two
-- submits never deadlock. Names only, never values: for each change its op, table, row, the registered columns its
-- patch names, and a status: clean, merged (the row moved, but in no column this change touches), or conflict with a
-- kind (gone, stale_base, changed) and the columns at stake.
CREATE FUNCTION internal.sandbox_check(p_sandbox uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
declare
  s public.sandboxes := internal.sandbox_actor(p_sandbox);
  ch public.sandbox_changes;
  head bigint;
  head_project uuid;
  pruned bigint;
  last_op text;
  moved text[];
  keys text[];
  out jsonb := '[]'::jsonb;
  item jsonb;
begin
  perform 1 from internal.row_heads h
   where (h.table_name, h.row_id) in (select c.table_name, c.row_id from public.sandbox_changes c where c.sandbox_id = s.id)
   order by h.table_name, h.row_id for update;
  select coalesce(max(z.pruned_id), 0) into pruned from internal.project_event_horizon z where z.project_id = s.project_id;
  for ch in select * from public.sandbox_changes c where c.sandbox_id = s.id and c.status in ('staged', 'conflict') order by c.id loop
    select array_agg(k order by k) into keys from jsonb_object_keys(ch.patch) k
     where exists (select 1 from internal.api_columns col where col.table_name = ch.table_name and col.column_name = k
                     and (case ch.op when 'insert' then col.insertable else col.updatable end));
    item := jsonb_build_object('change_id', ch.id, 'op', ch.op, 'table', ch.table_name, 'row_id', ch.row_id,
                               'keys', to_jsonb(coalesce(keys, '{}'::text[])));
    select h.event_id, h.project_id into head, head_project from internal.row_heads h
     where h.table_name = ch.table_name and h.row_id = ch.row_id;
    if ch.op = 'insert' then
      item := item || '{"status": "clean"}';
    elsif head_project is not null and head_project <> s.project_id then
      item := item || '{"status": "conflict", "kind": "not_permitted", "columns": []}';
    elsif head is null or head <= ch.base_event then
      item := item || '{"status": "clean"}';
    else
      select e.op into last_op from public.project_events e where e.id = head;
      select coalesce(array_agg(distinct m order by m), '{}') into moved
        from public.project_events e, unnest(e.cols) m
       where e.project_id = s.project_id and e.table_name = ch.table_name and e.row_id = ch.row_id and e.id > ch.base_event;
      if last_op = 'delete' then
        item := item || '{"status": "conflict", "kind": "gone", "columns": []}';
      elsif ch.base_event < pruned then
        item := item || '{"status": "conflict", "kind": "stale_base", "columns": []}';
      elsif ch.op = 'delete' then
        item := item || jsonb_build_object('status', 'conflict', 'kind', 'changed', 'columns', to_jsonb(moved));
      elsif not (moved && coalesce(keys, '{}'::text[])) then
        item := item || '{"status": "merged"}';
      else
        item := item || jsonb_build_object('status', 'conflict', 'kind', 'changed',
          'columns', (select to_jsonb(coalesce(array_agg(m order by m), '{}'::text[])) from unnest(moved) m where m = any(keys)));
      end if;
    end if;
    out := out || jsonb_build_array(item);
  end loop;
  return out;
end $$;

-- The only writer of a change's status and conflict, and of a sandbox's state. Every move is checked here: the owner
-- sends an open sandbox to review, or applies it (where it may apply without review); a person who shapes the project
-- applies or rejects one in review. With no state, it only records conflicts. Returns the project's event cursor.
CREATE FUNCTION internal.sandbox_mark(p_sandbox uuid, p_marks jsonb, p_state text, p_note text DEFAULT NULL) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
declare
  s public.sandboxes := internal.sandbox_actor(p_sandbox);
  me uuid := (select auth.uid());
  is_owner boolean;
  m jsonb;
begin
  is_owner := s.owner_id = me and s.agent_id is not distinct from internal.current_agent();
  if p_state is not null then
    if s.state = 'open' and is_owner and p_state = 'in_review' then
      null;
    elsif s.state = 'open' and is_owner and p_state = 'merged' then
      if not internal.sandbox_may_apply(s.id) then raise exception 'not_allowed' using errcode = '42501'; end if;
    elsif s.state = 'in_review' and p_state in ('merged', 'rejected') and internal.current_agent() is null
          and internal.can_shape_project(s.project_id) then
      null;
    else
      raise exception 'not_allowed' using errcode = '42501';
    end if;
  elsif not (s.state = 'open' or (s.state = 'in_review' and internal.current_agent() is null)) then
    raise exception 'bad_state' using errcode = 'P0001';
  end if;
  for m in select * from jsonb_array_elements(coalesce(p_marks, '[]'::jsonb)) loop
    update public.sandbox_changes c
       set status = m->>'status', conflict = case when m->>'status' = 'conflict' then m->'conflict' end
     where c.id = (m->>'change_id')::bigint and c.sandbox_id = s.id and m->>'status' in ('applied', 'conflict', 'staged');
  end loop;
  if p_state is not null then
    update public.sandboxes x
       set state = p_state,
           submitted_at = case when p_state = 'in_review' then now() else x.submitted_at end,
           decided_at = case when p_state in ('merged', 'rejected') then now() else x.decided_at end,
           decided_by = case when p_state in ('merged', 'rejected') then me else x.decided_by end,
           decision_note = case when p_state = 'rejected' then left(p_note, 500) else x.decision_note end
     where x.id = s.id;
  end if;
  return coalesce((select max(e.id) from public.project_events e where e.project_id = s.project_id), 0);
end $$;

CREATE SCHEMA sandbox_rt;
REVOKE ALL ON SCHEMA sandbox_rt FROM PUBLIC;
GRANT USAGE ON SCHEMA sandbox_rt TO authenticated;

-- Lock the sandbox for a submit (its owner, from the same live agent, while open) or a decide (a person who shapes the
-- project, while in review), and return it. Anything else is not found or not allowed.
CREATE FUNCTION sandbox_rt.hold(p_sandbox uuid, p_for text) RETURNS public.sandboxes
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
declare s public.sandboxes;
begin
  -- An agent's writes are logged as the API whatever source it passes; `apply` may narrow that to 'mcp'.
  if internal.current_agent() is not null then perform set_config('cavern.source', 'api', true); end if;
  if p_for = 'submit' then
    s := internal.sandbox_load(p_sandbox);
    select * into s from public.sandboxes x where x.id = s.id for update;
    if s.state <> 'open' then raise exception 'bad_state' using errcode = 'P0001'; end if;
    return s;
  elsif p_for = 'decide' then
    if internal.current_agent() is not null then raise exception 'not_allowed' using errcode = '42501'; end if;
    select * into s from public.sandboxes x where x.id = p_sandbox for update;
    if s.id is null or not internal.can_access_project(s.project_id)
       or not (s.state in ('in_review', 'merged', 'rejected') or s.owner_id = (select auth.uid()) or s.shared) then
      raise exception 'not_found' using errcode = 'P0002';
    end if;
    if s.state <> 'in_review' or internal.can_shape_project(s.project_id) is not true then
      raise exception 'not_allowed' using errcode = '42501';
    end if;
    return s;
  end if;
  raise exception 'bad_op' using errcode = 'P0001';
end $$;
CREATE FUNCTION sandbox_rt.check(p_sandbox uuid) RETURNS jsonb
LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$ select internal.sandbox_check(p_sandbox) $$;
CREATE FUNCTION sandbox_rt.mark(p_sandbox uuid, p_marks jsonb, p_state text, p_note text DEFAULT NULL) RETURNS bigint
LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$ select internal.sandbox_mark(p_sandbox, p_marks, p_state, p_note) $$;
CREATE FUNCTION sandbox_rt.may_apply(p_sandbox uuid) RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$ select internal.sandbox_may_apply(p_sandbox) $$;
REVOKE ALL ON FUNCTION sandbox_rt.hold(uuid, text), sandbox_rt.check(uuid), sandbox_rt.mark(uuid, jsonb, text, text),
  sandbox_rt.may_apply(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sandbox_rt.hold(uuid, text), sandbox_rt.check(uuid), sandbox_rt.mark(uuid, jsonb, text, text),
  sandbox_rt.may_apply(uuid) TO authenticated;

-- Apply every staged change, as the caller, in one go (§3.6 steps 4 to 8). The caller's own row security and the
-- per-table agent rules decide each row; a conflict, a refused row or a duplicate writes nothing and comes back named.
-- An insert takes a new id (the staged row id was the client's own key); updates and deletes touch only the
-- sandbox's project. Values are cast through the table's own row type, tables and columns come from the registry only.
CREATE FUNCTION sandbox_rt.apply(p_sandbox uuid, p_source text) RETURNS jsonb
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

-- Submit: `review` sends it to the people who shape the project; `apply` writes it now (a person on what they could
-- write directly; an agent only with direct grants and no delete, else needs_review). Runs as the caller.
CREATE FUNCTION public.sandbox_submit(p_sandbox uuid, p_mode text, p_source text DEFAULT 'api') RETURNS jsonb
LANGUAGE plpgsql SET search_path TO '' AS $$
declare s public.sandboxes;
begin
  if p_mode is null or p_mode not in ('review', 'apply') then raise exception 'bad_mode' using errcode = 'P0001'; end if;
  s := sandbox_rt.hold(p_sandbox, 'submit');   -- locked until this call ends: a retry or a stage waits its turn
  if not exists (select 1 from public.sandbox_changes c where c.sandbox_id = s.id) then
    raise exception 'empty' using errcode = 'P0001';
  end if;
  if p_mode = 'review' then
    perform sandbox_rt.mark(s.id, '[]'::jsonb, 'in_review');
    return jsonb_build_object('ok', true, 'sandbox_id', s.id, 'state', 'in_review');
  end if;
  if not sandbox_rt.may_apply(s.id) then raise exception 'needs_review' using errcode = '42501'; end if;
  return sandbox_rt.apply(s.id, p_source);
end $$;

-- Decide on a sandbox in review: a person who shapes the project applies it (as themselves) or rejects it with a note.
CREATE FUNCTION public.sandbox_decide(p_sandbox uuid, p_decision text, p_note text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SET search_path TO '' AS $$
declare s public.sandboxes;
begin
  if p_decision is null or p_decision not in ('apply', 'reject') then raise exception 'bad_decision' using errcode = 'P0001'; end if;
  s := sandbox_rt.hold(p_sandbox, 'decide');   -- locked: two reviewers deciding at once take turns
  if p_decision = 'reject' then
    perform sandbox_rt.mark(s.id, '[]'::jsonb, 'rejected', p_note);
    return jsonb_build_object('ok', true, 'sandbox_id', s.id, 'state', 'rejected');
  end if;
  return sandbox_rt.apply(s.id, null);
end $$;

-- The invoker functions run as the caller, and signed-in callers hold no USAGE on `internal` (plpgsql resolves names
-- at run time). So the few helpers they need live in their own schema, `sandbox_rt`, which the API does not expose:
-- thin definer wrappers that each check who is calling, and the invoker `apply`. USAGE on it is all that is granted.
REVOKE ALL ON FUNCTION internal.sandbox_actor(uuid), internal.sandbox_may_apply(uuid), internal.sandbox_check(uuid),
  internal.sandbox_mark(uuid, jsonb, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION sandbox_rt.apply(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sandbox_rt.apply(uuid, text) TO authenticated;
REVOKE ALL ON FUNCTION public.sandbox_submit(uuid, text, text), public.sandbox_decide(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sandbox_submit(uuid, text, text), public.sandbox_decide(uuid, text, text) TO authenticated;
