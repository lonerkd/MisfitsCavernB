-- BACKLOG 3.88, slice 11: a staged id inside JSON or an array. Since `20270102060000_sandbox_staged_links` a top-level
-- uuid column that names a row the same sandbox inserts takes that row's real id when the sandbox is applied. A thing's
-- fields (`project_items.fields`, JSON) can name another thing too, and a uuid[] column holds ids in a list, so the swap
-- now reaches every string inside a uuid, uuid[], json or jsonb column, at any depth, in arrays and object values (an
-- object's keys stay as written). Inserts are applied in the order their references need: an insert goes once every
-- staged insert it names has gone, in staged order among the ready ones; inserts left waiting on each other (a cycle)
-- go in staged order and fail on their own foreign key as before. The safety rule is unchanged: a key is swapped only
-- when it is fresh (used by one insert only and naming no row anywhere).
-- Bringing a draft up to date (`sandbox_rebase`) also merges past the top level of a JSON object: a field that both
-- sides changed merges again inside it when both are objects, and a list of plain values (text, numbers, ids, no
-- repeats) merges as a set, keeping what either side added and dropping what either side removed, in the order the
-- project has now with your additions at the end. Anything else both sides changed stays a conflict.
-- Adds two pure helpers and replaces two function bodies; drops and deletes nothing.

-- A value with every string that names a key in the map replaced by the key's new id, at any depth.
CREATE FUNCTION sandbox_rt.swap_ids(p_value jsonb, p_ids jsonb) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path TO '' AS $$
begin
  if p_value is null or p_ids is null or p_ids = '{}'::jsonb then return p_value; end if;
  case jsonb_typeof(p_value)
    when 'string' then
      if pg_input_is_valid(p_value #>> '{}', 'uuid') and p_ids ? ((p_value #>> '{}')::uuid::text) then
        return p_ids -> ((p_value #>> '{}')::uuid::text);
      end if;
      return p_value;
    when 'array' then
      return (select coalesce(jsonb_agg(sandbox_rt.swap_ids(e.v, p_ids) order by e.n), '[]'::jsonb)
                from jsonb_array_elements(p_value) with ordinality e(v, n));
    when 'object' then
      return (select coalesce(jsonb_object_agg(e.k, sandbox_rt.swap_ids(e.v, p_ids)), '{}'::jsonb)
                from jsonb_each(p_value) e(k, v));
    else return p_value;
  end case;
end $$;

-- The keys of a list that a value names anywhere inside it.
CREATE FUNCTION sandbox_rt.named_keys(p_value jsonb, p_keys text[]) RETURNS text[]
LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  select coalesce(array_agg(distinct (s.v #>> '{}')::uuid::text), '{}'::text[])
    from jsonb_path_query(p_value, 'strict $.**') s(v)
   where jsonb_typeof(s.v) = 'string' and pg_input_is_valid(s.v #>> '{}', 'uuid')
     and (s.v #>> '{}')::uuid::text = any(p_keys)
$$;
REVOKE ALL ON FUNCTION sandbox_rt.swap_ids(jsonb, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION sandbox_rt.named_keys(jsonb, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sandbox_rt.swap_ids(jsonb, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION sandbox_rt.named_keys(jsonb, text[]) TO authenticated;

-- The three-way merge of `20270102050000`, now recursive: a key both sides changed merges again when all three are
-- objects, and a list of distinct plain values merges as a set. Returns null where the two sides truly disagree.
CREATE OR REPLACE FUNCTION sandbox_rt.merge3(p_base jsonb, p_now jsonb, p_yours jsonb) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path TO '' AS $$
declare
  k text;
  b jsonb; n jsonb; y jsonb;
  inner_merge jsonb;
  out jsonb := '{}'::jsonb;
begin
  if jsonb_typeof(p_base) = 'array' and jsonb_typeof(p_now) = 'array' and jsonb_typeof(p_yours) = 'array' then
    -- A set of plain values only: no objects or lists inside, no repeats on any side.
    if exists (select 1 from jsonb_array_elements(p_base || p_now || p_yours) e(v) where jsonb_typeof(e.v) in ('object', 'array'))
       or (select count(*) <> count(distinct e.v) from jsonb_array_elements(p_base) e(v))
       or (select count(*) <> count(distinct e.v) from jsonb_array_elements(p_now) e(v))
       or (select count(*) <> count(distinct e.v) from jsonb_array_elements(p_yours) e(v)) then
      return null;
    end if;
    return (select coalesce(jsonb_agg(x.v order by x.side, x.n), '[]'::jsonb) from (
              select e.v, 0 as side, e.n from jsonb_array_elements(p_now) with ordinality e(v, n)
               where not (p_base @> jsonb_build_array(e.v) and not p_yours @> jsonb_build_array(e.v))
              union all
              select e.v, 1, e.n from jsonb_array_elements(p_yours) with ordinality e(v, n)
               where not p_base @> jsonb_build_array(e.v) and not p_now @> jsonb_build_array(e.v)) x);
  end if;
  if jsonb_typeof(p_base) is distinct from 'object' or jsonb_typeof(p_now) is distinct from 'object'
     or jsonb_typeof(p_yours) is distinct from 'object' then
    return null;
  end if;
  for k in select x from jsonb_object_keys(p_base || p_now || p_yours) x loop
    b := case when p_base ? k then jsonb_build_array(p_base->k) end;
    n := case when p_now ? k then jsonb_build_array(p_now->k) end;
    y := case when p_yours ? k then jsonb_build_array(p_yours->k) end;
    if y is distinct from b then
      if n is distinct from b and n is distinct from y then
        if b is null or n is null or y is null then return null; end if;
        inner_merge := sandbox_rt.merge3(b->0, n->0, y->0);
        if inner_merge is null then return null; end if;
        out := out || jsonb_build_object(k, inner_merge);
      elsif y is not null then
        out := out || jsonb_build_object(k, y->0);
      end if;
    elsif n is not null then
      out := out || jsonb_build_object(k, n->0);
    end if;
  end loop;
  return out;
end $$;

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
  ids jsonb := '{}'::jsonb;        -- each staged insert's own key, to the id the row took
  fresh text[];                     -- the keys that may be swapped
  ordered jsonb;
  id_cols text[];                   -- the columns whose values may hold ids: uuid, uuid[], json, jsonb
  patch jsonb;
  pend jsonb;                       -- inserts not yet ordered: change id, own key, the fresh keys it names
  ready jsonb;
  placed text[] := '{}'::text[];    -- the keys of the inserts ordered so far
  done_ids bigint[] := '{}'::bigint[];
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

  fresh := sandbox_rt.fresh_keys(s.id);
  -- Inserts first, each once the staged inserts it names have gone (staged order among the ready ones); then updates
  -- and deletes in staged order. Inserts that wait on each other go last, in staged order.
  select coalesce(jsonb_agg(jsonb_build_object('item', i.item, 'key', c.row_id::text,
                                               'needs', to_jsonb(array_remove(sandbox_rt.named_keys(c.patch, fresh), c.row_id::text))
                             ) order by c.id), '[]'::jsonb)
    into pend from jsonb_array_elements(checked) i(item)
    join public.sandbox_changes c on c.id = (i.item->>'change_id')::bigint where c.op = 'insert';
  ordered := '[]'::jsonb;
  loop
    exit when jsonb_array_length(pend) = 0;
    select coalesce(jsonb_agg(p.v order by (p.v->'item'->>'change_id')::bigint), '[]'::jsonb) into ready
      from jsonb_array_elements(pend) p(v)
     where (select coalesce(array_agg(x), '{}'::text[]) from jsonb_array_elements_text(p.v->'needs') x) <@ placed;
    if jsonb_array_length(ready) = 0 then
      select ordered || coalesce(jsonb_agg(p.v->'item' order by (p.v->'item'->>'change_id')::bigint), '[]'::jsonb)
        into ordered from jsonb_array_elements(pend) p(v);
      exit;
    end if;
    select ordered || jsonb_agg(r.v->'item' order by (r.v->'item'->>'change_id')::bigint),
           placed || array_agg(r.v->>'key'), done_ids || array_agg((r.v->'item'->>'change_id')::bigint)
      into ordered, placed, done_ids from jsonb_array_elements(ready) r(v);
    select coalesce(jsonb_agg(p.v order by (p.v->'item'->>'change_id')::bigint), '[]'::jsonb) into pend
      from jsonb_array_elements(pend) p(v) where not ((p.v->'item'->>'change_id')::bigint = any(done_ids));
  end loop;
  select ordered || coalesce(jsonb_agg(i.item order by c.id), '[]'::jsonb) into ordered
    from jsonb_array_elements(checked) i(item)
    join public.sandbox_changes c on c.id = (i.item->>'change_id')::bigint where c.op <> 'insert';

  begin
    for item in select * from jsonb_array_elements(ordered) loop
      failing := (item->>'change_id')::bigint;
      select * into ch from public.sandbox_changes c where c.id = failing;
      -- A value that names a row this sandbox inserts earlier (a link to a new thing, a card on a new board, a thing's
      -- field naming a new thing) takes that row's real id, at any depth; every other value goes as staged.
      select coalesce(array_agg(a.attname::text), '{}') into id_cols from pg_catalog.pg_attribute a
       where a.attrelid = format('public.%I', ch.table_name)::regclass
         and a.atttypid in ('uuid'::regtype, 'uuid[]'::regtype, 'json'::regtype, 'jsonb'::regtype)
         and a.attnum > 0 and not a.attisdropped;
      select coalesce(jsonb_object_agg(e.key,
               case when e.key = any(id_cols) then sandbox_rt.swap_ids(e.value, ids) else e.value end), '{}'::jsonb)
        into patch from jsonb_each(ch.patch) e;
      select string_agg(format('%I', k), ', ' order by k), string_agg(format('r.%I', k), ', ' order by k)
        into cols, rcols from jsonb_array_elements_text(item->'keys') k;
      new_id := null;
      if ch.op = 'insert' then
        execute format('insert into public.%I (project_id, %s) select $2, %s from jsonb_populate_record(null::public.%I, $1) r returning id',
                       ch.table_name, cols, rcols, ch.table_name)
          into new_id using patch, s.project_id;
        get diagnostics n = row_count;
        if ch.row_id::text = any(fresh) then ids := ids || jsonb_build_object(ch.row_id::text, new_id); end if;
      elsif ch.op = 'update' then
        execute format('update public.%I as t set (%s) = (select %s from jsonb_populate_record(null::public.%I, $1) r) where t.id = $2 and t.project_id = $3',
                       ch.table_name, cols, rcols, ch.table_name)
          using patch, ch.row_id, s.project_id;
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

