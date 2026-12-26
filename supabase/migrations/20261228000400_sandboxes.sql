-- Sandboxes, part one (BACKLOG 3.88 slice 11a; build pack 10-13 M11′ with the owner's per-tool shape, 2026-12-26).
-- A sandbox is one person's or one agent's staged changes to one project, private until shared or submitted. It
-- belongs to the tools it was opened for: one tool, or a workflow that names every tool it touches up front, and a
-- staged change may only touch the tables of those tools. Caps are per tool, under one project cap. Reading the
-- project and its data stays shared: a sandbox holds only the changes, never a copy. This part opens, stages,
-- unstages, shares and abandons; checking, submitting and review are part two (slice 11b). Adds only; drops nothing.

-- The tools a sandbox can be opened for, and their caps. A tool's tables are in internal.api_tables.
CREATE TABLE internal.sandbox_tools (
  tool text PRIMARY KEY CHECK (tool ~ '^[a-z][a-z0-9_]{1,31}$'),
  label text NOT NULL,
  open_cap integer NOT NULL DEFAULT 5 CHECK (open_cap BETWEEN 1 AND 50),      -- open sandboxes per person per project
  change_cap integer NOT NULL DEFAULT 200 CHECK (change_cap BETWEEN 1 AND 500) -- staged changes per sandbox
);
INSERT INTO internal.sandbox_tools (tool, label) VALUES ('things', 'Things and links');

-- The tables a sandbox may write, the tool each belongs to, and the scopes an agent needs. A column is insertable or
-- updatable here only where a person may insert or update it directly (a test pins this against the grants).
CREATE TABLE internal.api_tables (
  table_name text PRIMARY KEY,
  tool text NOT NULL REFERENCES internal.sandbox_tools(tool),
  read_scope text NOT NULL REFERENCES internal.api_scopes(scope),
  write_scope text NOT NULL REFERENCES internal.api_scopes(scope),
  propose_only boolean NOT NULL DEFAULT false
);
CREATE INDEX api_tables_tool_idx ON internal.api_tables (tool);
CREATE TABLE internal.api_columns (
  table_name text NOT NULL REFERENCES internal.api_tables(table_name) ON DELETE CASCADE,
  column_name text NOT NULL,
  insertable boolean NOT NULL DEFAULT false,
  updatable boolean NOT NULL DEFAULT false,
  PRIMARY KEY (table_name, column_name),
  CONSTRAINT api_columns_never_keys CHECK (column_name NOT IN ('id', 'project_id'))
);
INSERT INTO internal.api_tables (table_name, tool, read_scope, write_scope) VALUES
  ('project_items', 'things', 'items.read', 'items.write'),
  ('links', 'things', 'items.read', 'items.write');
INSERT INTO internal.api_columns (table_name, column_name, insertable, updatable) VALUES
  ('project_items', 'kind', true, false), ('project_items', 'label', true, true),
  ('project_items', 'fields', true, true), ('project_items', 'sort_order', true, true),
  ('links', 'from_entity', true, false), ('links', 'to_entity', true, false), ('links', 'kind', true, false);
REVOKE ALL ON internal.sandbox_tools, internal.api_tables, internal.api_columns FROM PUBLIC, anon, authenticated;

CREATE TABLE public.sandboxes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  agent_id uuid REFERENCES public.agents(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  tools text[] NOT NULL CHECK (cardinality(tools) BETWEEN 1 AND 8),
  state text NOT NULL DEFAULT 'open'
    CHECK (state IN ('open', 'in_review', 'merged', 'rejected', 'abandoned', 'expired')),
  shared boolean NOT NULL DEFAULT false,
  base_event bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '14 days',
  submitted_at timestamptz,
  decided_at timestamptz,
  decided_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  decision_note text CHECK (char_length(decision_note) <= 500)
);
CREATE INDEX sandboxes_project_idx ON public.sandboxes (project_id, state);
CREATE INDEX sandboxes_owner_idx ON public.sandboxes (owner_id, project_id);
CREATE INDEX sandboxes_agent_idx ON public.sandboxes (agent_id) WHERE agent_id IS NOT NULL;
CREATE INDEX sandboxes_decided_by_idx ON public.sandboxes (decided_by) WHERE decided_by IS NOT NULL;
CREATE TRIGGER sandboxes_touch_updated_at BEFORE UPDATE ON public.sandboxes
  FOR EACH ROW EXECUTE FUNCTION internal.ad_touch_updated_at();

CREATE TABLE public.sandbox_changes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sandbox_id uuid NOT NULL REFERENCES public.sandboxes(id) ON DELETE CASCADE,
  table_name text NOT NULL REFERENCES internal.api_tables(table_name),
  row_id uuid NOT NULL,
  op text NOT NULL CHECK (op IN ('insert', 'update', 'delete', 'propose')),
  base_event bigint,
  base jsonb,                              -- the patched columns' values when they were read, for a three-way view
  patch jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(patch) = 'object' AND octet_length(patch::text) <= 65536),
  status text NOT NULL DEFAULT 'staged' CHECK (status IN ('staged', 'applied', 'conflict', 'rejected')),
  conflict jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sandbox_changes_one_per_row UNIQUE (sandbox_id, table_name, row_id),
  CONSTRAINT sandbox_changes_base CHECK ((op = 'insert') = (base_event IS NULL))
);
CREATE INDEX sandbox_changes_table_idx ON public.sandbox_changes (table_name);
CREATE TRIGGER sandbox_changes_touch_updated_at BEFORE UPDATE ON public.sandbox_changes
  FOR EACH ROW EXECUTE FUNCTION internal.ad_touch_updated_at();

ALTER TABLE public.sandboxes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sandbox_changes ENABLE ROW LEVEL SECURITY;
-- A person sees their own sandboxes (their agents' too, so they can follow and abandon them); an agent sees only the
-- ones it opened; people who shape the project see shared and submitted ones.
CREATE POLICY "sandboxes read" ON public.sandboxes FOR SELECT TO authenticated USING (
  internal.can_access_project(project_id) AND (
    (owner_id = (SELECT auth.uid())
       AND ((SELECT internal.current_agent()) IS NULL OR agent_id = (SELECT internal.current_agent())))
    OR ((SELECT internal.current_agent()) IS NULL
        AND (shared OR state IN ('in_review', 'merged', 'rejected'))
        AND internal.can_shape_project(project_id))));
CREATE POLICY "sandbox changes read" ON public.sandbox_changes FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.sandboxes s WHERE s.id = sandbox_changes.sandbox_id));   -- inherits the policy above
REVOKE ALL ON public.sandboxes, public.sandbox_changes FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.sandboxes, public.sandbox_changes TO authenticated;
-- Every write goes through the functions below. The per-table agent layer (20261227020000): an agent's read is
-- already narrowed by the policies above, and it never writes these tables directly.
CREATE POLICY "agent scope read" ON public.sandboxes AS RESTRICTIVE FOR SELECT TO authenticated USING ((SELECT internal.current_agent()) IS NULL OR true);
CREATE POLICY "agent scope add" ON public.sandboxes AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK ((SELECT internal.current_agent()) IS NULL);
CREATE POLICY "agent scope change" ON public.sandboxes AS RESTRICTIVE FOR UPDATE TO authenticated USING ((SELECT internal.current_agent()) IS NULL) WITH CHECK ((SELECT internal.current_agent()) IS NULL);
CREATE POLICY "agent scope remove" ON public.sandboxes AS RESTRICTIVE FOR DELETE TO authenticated USING ((SELECT internal.current_agent()) IS NULL);
CREATE POLICY "agent scope read" ON public.sandbox_changes AS RESTRICTIVE FOR SELECT TO authenticated USING ((SELECT internal.current_agent()) IS NULL OR true);
CREATE POLICY "agent scope add" ON public.sandbox_changes AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK ((SELECT internal.current_agent()) IS NULL);
CREATE POLICY "agent scope change" ON public.sandbox_changes AS RESTRICTIVE FOR UPDATE TO authenticated USING ((SELECT internal.current_agent()) IS NULL) WITH CHECK ((SELECT internal.current_agent()) IS NULL);
CREATE POLICY "agent scope remove" ON public.sandbox_changes AS RESTRICTIVE FOR DELETE TO authenticated USING ((SELECT internal.current_agent()) IS NULL);

-- Π2: no foreign key from the event log to sandboxes (the log's append-only guard would refuse ON DELETE SET NULL).
CREATE INDEX project_events_sandbox_idx ON public.project_events (sandbox_id) WHERE sandbox_id IS NOT NULL;

-- The project cap: open sandboxes per person per project, across every tool; and per agent.
CREATE FUNCTION internal.sandbox_caps() RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  select '{"project_open": 20, "agent_open": 5, "project_changes": 500, "per_call": 100}'::jsonb
$$;

-- The caller's own sandbox, for a change to it: its owner, from the same agent (or the owner as a person, where
-- `owner_may_act` lets a person act on their agent's sandbox). Anything else is not found.
CREATE FUNCTION internal.sandbox_load(p_sandbox uuid, owner_may_act boolean DEFAULT false) RETURNS public.sandboxes
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
declare s public.sandboxes;
begin
  select * into s from public.sandboxes x where x.id = p_sandbox;
  if s.id is null or s.owner_id is distinct from (select auth.uid())
     or not internal.can_access_project(s.project_id)
     or not (s.agent_id is not distinct from internal.current_agent()
             or (owner_may_act and internal.current_agent() is null)) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return s;
end $$;

CREATE FUNCTION public.sandbox_open(p_project uuid, p_name text, p_tools text[]) RETURNS public.sandboxes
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

-- The version (the row's latest event) of each named row, for staging against. Numbers only, never values; only rows
-- of the sandbox's own project, of a table its tools cover, with the read scope for an agent; 0 where a row has none.
CREATE FUNCTION public.sandbox_versions(p_sandbox uuid, p_table text, p_ids uuid[])
RETURNS TABLE (row_id uuid, version bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
declare
  s public.sandboxes := internal.sandbox_load(p_sandbox, true);
  a internal.api_tables;
begin
  select * into a from internal.api_tables x where x.table_name = p_table;
  if a.table_name is null or not (a.tool = any(s.tools)) then raise exception 'bad_table' using errcode = 'P0001'; end if;
  if cardinality(coalesce(p_ids, '{}'::uuid[])) > 200 then raise exception 'too_many_changes' using errcode = 'P0001'; end if;
  if not internal.agent_may(s.project_id, a.read_scope) then raise exception 'missing_scope' using errcode = '42501'; end if;
  return query
    select i.id, coalesce(h.event_id, 0)
      from unnest(p_ids) as i(id)
      left join internal.row_heads h on h.table_name = p_table and h.row_id = i.id and h.project_id = s.project_id;
end $$;

-- Stage changes: one per row per sandbox, folded (insert then update is one insert; insert then delete removes it;
-- update then update merges; update then delete is a delete). Every key checked against the registry; nothing is
-- written to the project until a submit (part two).
CREATE FUNCTION public.sandbox_stage(p_sandbox uuid, p_changes jsonb) RETURNS SETOF public.sandbox_changes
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
  prev public.sandbox_changes;
  out_id bigint;
  touched bigint[] := '{}';
  allowed text[];
begin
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
    end if;

    select * into prev from public.sandbox_changes x
     where x.sandbox_id = s.id and x.table_name = a.table_name and x.row_id = v_row for update;
    if prev.id is null then
      insert into public.sandbox_changes (sandbox_id, table_name, row_id, op, base_event, base, patch)
      values (s.id, a.table_name, v_row, v_op, v_base, case when v_op = 'update' then c->'base' end, v_patch)
      returning id into out_id;
    elsif prev.op = 'insert' and v_op = 'update' then
      -- Only columns that may be inserted fold into a staged insert.
      if exists (select 1 from jsonb_object_keys(v_patch) k where not exists (
        select 1 from internal.api_columns col where col.table_name = a.table_name and col.column_name = k and col.insertable)) then
        raise exception 'bad_column' using errcode = 'P0001';
      end if;
      update public.sandbox_changes set patch = prev.patch || v_patch where id = prev.id returning id into out_id;
    elsif prev.op = 'insert' and v_op = 'delete' then
      delete from public.sandbox_changes where id = prev.id;
      out_id := null;
    elsif prev.op = 'update' and v_op = 'update' then
      update public.sandbox_changes
         set patch = prev.patch || v_patch, base_event = greatest(prev.base_event, v_base),
             base = coalesce(prev.base, '{}'::jsonb) || coalesce(c->'base', '{}'::jsonb)
       where id = prev.id returning id into out_id;
    elsif prev.op = 'update' and v_op = 'delete' then
      update public.sandbox_changes set op = 'delete', patch = '{}'::jsonb, base = null, base_event = v_base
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

CREATE FUNCTION public.sandbox_unstage(p_change bigint) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
declare sid uuid; s public.sandboxes;
begin
  select x.sandbox_id into sid from public.sandbox_changes x where x.id = p_change;
  if sid is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  s := internal.sandbox_load(sid);
  if s.state <> 'open' then raise exception 'bad_state' using errcode = 'P0001'; end if;
  delete from public.sandbox_changes where id = p_change;
end $$;

-- A person shares their own open sandbox with the people who shape the project (collaboration before submitting).
CREATE FUNCTION public.sandbox_share(p_sandbox uuid, p_shared boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
declare s public.sandboxes;
begin
  if internal.current_agent() is not null then raise exception 'not_allowed' using errcode = '42501'; end if;
  s := internal.sandbox_load(p_sandbox, true);
  if s.state <> 'open' then raise exception 'bad_state' using errcode = 'P0001'; end if;
  update public.sandboxes set shared = coalesce(p_shared, false) where id = s.id;
end $$;

-- Its owner (or the agent that opened it) gives it up; a person may also abandon their own agent's.
CREATE FUNCTION public.sandbox_abandon(p_sandbox uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
declare s public.sandboxes := internal.sandbox_load(p_sandbox, true);
begin
  if s.state not in ('open', 'in_review') then raise exception 'bad_state' using errcode = 'P0001'; end if;
  update public.sandboxes set state = 'abandoned' where id = s.id;
end $$;

REVOKE ALL ON FUNCTION internal.sandbox_caps(), internal.sandbox_load(uuid, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sandbox_open(uuid, text, text[]), public.sandbox_versions(uuid, text, uuid[]),
  public.sandbox_stage(uuid, jsonb), public.sandbox_unstage(bigint), public.sandbox_share(uuid, boolean),
  public.sandbox_abandon(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sandbox_open(uuid, text, text[]), public.sandbox_versions(uuid, text, uuid[]),
  public.sandbox_stage(uuid, jsonb), public.sandbox_unstage(bigint), public.sandbox_share(uuid, boolean),
  public.sandbox_abandon(uuid) TO authenticated;

-- Expiry: an open sandbox with nothing staged for 14 days, or one waiting in review for 30, expires; expired and
-- abandoned ones are deleted 7 days later. Merged and rejected stay as the record. The log keeps their ids (Π2).
CREATE FUNCTION internal.sandboxes_expire() RETURNS void LANGUAGE sql SET search_path TO '' AS $$
  update public.sandboxes set state = 'expired'
   where (state = 'open' and expires_at < now()) or (state = 'in_review' and submitted_at < now() - interval '30 days');
  delete from public.sandboxes where state in ('expired', 'abandoned') and updated_at < now() - interval '7 days';
$$;
REVOKE ALL ON FUNCTION internal.sandboxes_expire() FROM PUBLIC, anon, authenticated;
SELECT cron.schedule('sandboxes-expire', '23 4 * * *', 'select internal.sandboxes_expire()');
