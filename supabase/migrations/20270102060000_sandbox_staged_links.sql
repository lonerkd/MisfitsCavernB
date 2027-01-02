-- BACKLOG 3.88, slice 11's staged links: a change may name a row that the same sandbox inserts, such as a link to a
-- new thing or a card on a new board. An insert still takes a new id when it is applied (the staged row id is only the
-- client's own key), so applying now keeps a map from each staged insert's key to the id its row took, and a uuid
-- column's value that names that key takes the real id. Inserts that name no staged key apply first, then inserts that
-- do, then updates and deletes, each group in the order it was staged. A key is swapped only when it is safe: it names
-- no row that exists anywhere (the row heads) and no other insert in the sandbox uses it, so a key can never redirect a
-- reference meant for a real row. Only top-level uuid columns are swapped; ids inside JSON or arrays go as staged.
-- Adds one definer helper and replaces one function body; drops and deletes nothing.

-- The staged insert keys of a sandbox that are safe to swap: used by one insert only, and naming no row anywhere.
CREATE FUNCTION internal.sandbox_fresh_keys(p_sandbox uuid) RETURNS text[]
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
declare s public.sandboxes := internal.sandbox_actor(p_sandbox);
begin
  return coalesce((
    select array_agg(k.key)
      from (select c.row_id::text as key from public.sandbox_changes c
             where c.sandbox_id = s.id and c.op = 'insert' group by c.row_id having count(*) = 1) k
     where not exists (select 1 from internal.row_heads h where h.row_id = k.key::uuid)), '{}'::text[]);
end $$;
CREATE FUNCTION sandbox_rt.fresh_keys(p_sandbox uuid) RETURNS text[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$ select internal.sandbox_fresh_keys(p_sandbox) $$;
REVOKE ALL ON FUNCTION internal.sandbox_fresh_keys(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION sandbox_rt.fresh_keys(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sandbox_rt.fresh_keys(uuid) TO authenticated;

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
  uuid_cols text[];
  patch jsonb;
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
  -- Inserts that name no fresh key first, then inserts that do, then updates and deletes; staged order within each.
  select coalesce(jsonb_agg(x.item order by x.rank, (x.item->>'change_id')::bigint), '[]'::jsonb) into ordered
    from (select i.item,
                 case when c.op <> 'insert' then 2
                      when exists (select 1 from jsonb_each(c.patch) e
                                    where jsonb_typeof(e.value) = 'string' and pg_input_is_valid(e.value #>> '{}', 'uuid')
                                      and (e.value #>> '{}')::uuid::text = any(fresh)) then 1
                      else 0 end as rank
            from jsonb_array_elements(checked) i(item)
            join public.sandbox_changes c on c.id = (i.item->>'change_id')::bigint) x;

  begin
    for item in select * from jsonb_array_elements(ordered) loop
      failing := (item->>'change_id')::bigint;
      select * into ch from public.sandbox_changes c where c.id = failing;
      -- A value that names a row this sandbox inserts earlier (a link to a new thing, a card on a new board) takes that
      -- row's real id; every other value goes as staged.
      select coalesce(array_agg(a.attname::text), '{}') into uuid_cols from pg_catalog.pg_attribute a
       where a.attrelid = format('public.%I', ch.table_name)::regclass and a.atttypid = 'uuid'::regtype
         and a.attnum > 0 and not a.attisdropped;
      select coalesce(jsonb_object_agg(e.key,
               case when e.key = any(uuid_cols) and jsonb_typeof(e.value) = 'string'
                         and pg_input_is_valid(e.value #>> '{}', 'uuid') and ids ? ((e.value #>> '{}')::uuid::text)
                    then ids -> ((e.value #>> '{}')::uuid::text) else e.value end), '{}'::jsonb)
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

