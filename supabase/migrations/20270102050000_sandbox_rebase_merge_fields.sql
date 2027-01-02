-- BACKLOG 3.88, slice 11's three-way merge: bringing a sandbox up to date merges edits to a JSON object column (a
-- thing's fields) key by key instead of calling them a clash. Where the row moved only in such columns, and for each
-- key either the draft or the project changed it (or both to the same value), the change is staged again on the row's
-- head with the merged object, so it applies cleanly. A key both sides changed differently stays a conflict, marked as
-- before. The merge runs as the caller, on values the caller's row security lets them read, and stages through
-- public.sandbox_stage, so it can do nothing a person restaging by hand could not. Replaces one function body and adds a
-- pure helper; drops and deletes nothing.

-- The three-way merge of two JSON objects against their common base, or null where a key was changed both ways. A key
-- that is missing and a key set to JSON null are told apart: each value is held wrapped in a one-item array, and a
-- missing key as SQL null.
CREATE FUNCTION sandbox_rt.merge3(p_base jsonb, p_now jsonb, p_yours jsonb) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path TO '' AS $$
declare
  k text;
  b jsonb; n jsonb; y jsonb;
  out jsonb := '{}'::jsonb;
begin
  if jsonb_typeof(p_base) is distinct from 'object' or jsonb_typeof(p_now) is distinct from 'object'
     or jsonb_typeof(p_yours) is distinct from 'object' then
    return null;
  end if;
  for k in select x from jsonb_object_keys(p_base || p_now || p_yours) x loop
    b := case when p_base ? k then jsonb_build_array(p_base->k) end;
    n := case when p_now ? k then jsonb_build_array(p_now->k) end;
    y := case when p_yours ? k then jsonb_build_array(p_yours->k) end;
    if y is distinct from b then
      if n is distinct from b and n is distinct from y then return null; end if;
      if y is not null then out := out || jsonb_build_object(k, y->0); end if;
    elsif n is not null then
      out := out || jsonb_build_object(k, n->0);
    end if;
  end loop;
  return out;
end $$;
REVOKE ALL ON FUNCTION sandbox_rt.merge3(jsonb, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sandbox_rt.merge3(jsonb, jsonb, jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.sandbox_rebase(p_sandbox uuid) RETURNS jsonb
LANGUAGE plpgsql SET search_path TO '' AS $$
declare
  s public.sandboxes;
  checked jsonb;
  item jsonb;
  ch public.sandbox_changes;
  cur jsonb;
  k text;
  merged jsonb;
  one jsonb;
  patch jsonb;
  base jsonb;
  head bigint;
  conflicts jsonb := '[]'::jsonb;
  marks jsonb := '[]'::jsonb;
  moved integer := 0;
  cleared integer := 0;
  folded integer := 0;
begin
  s := sandbox_rt.hold(p_sandbox, 'submit');   -- locked until this call ends: a stage or a submit waits its turn
  checked := sandbox_rt.rebase_moves(s.id);      -- also locks the touched row heads until this call ends
  for item in select * from jsonb_array_elements(checked) loop
    select * into ch from public.sandbox_changes c where c.id = (item->>'change_id')::bigint;
    if item->>'status' = 'conflict' then
      cur := null;
      begin
        execute format('select to_jsonb(t) from public.%I t where t.id = $1 and t.project_id = $2', item->>'table')
          into cur using ch.row_id, s.project_id;
      exception when others then cur := null;
      end;
      -- A clash only in JSON objects that merge key by key is staged again on the row's head, merged.
      -- A mark only an apply finds (a duplicate, a refused value or row) is never folded away.
      merged := null;
      if item->>'kind' = 'changed' and ch.op = 'update' and cur is not null and ch.base is not null
         and jsonb_array_length(item->'columns') > 0
         and (ch.status <> 'conflict' or ch.conflict->>'kind' in ('changed', 'gone', 'stale_base')) then
        patch := ch.patch;
        base := ch.base;
        merged := '{}'::jsonb;
        for k in select x from jsonb_array_elements_text(item->'columns') x loop
          one := sandbox_rt.merge3(ch.base->k, cur->k, ch.patch->k);
          if one is null then merged := null; exit; end if;
          patch := patch || jsonb_build_object(k, one);
          base := base || jsonb_build_object(k, cur->k);
        end loop;
      end if;
      if merged is not null then
        -- Staged again on its own: one that stage refuses (a cap, a scope, a column no longer open) stays a conflict.
        begin
          select v.version into head from public.sandbox_versions(s.id, ch.table_name, array[ch.row_id]) v;
          perform sandbox_rt.mark(s.id, jsonb_build_array(jsonb_build_object('change_id', ch.id, 'status', 'conflict',
                                  'conflict', '{"kind":"changed","columns":[]}'::jsonb)), null);
          perform public.sandbox_stage(s.id, jsonb_build_array(jsonb_build_object(
            'table', ch.table_name, 'op', 'update', 'row_id', ch.row_id, 'base_event', coalesce(head, 0),
            'base', base, 'patch', patch)));
          folded := folded + 1;
          if ch.status = 'conflict' then cleared := cleared + 1; end if;
        exception when others then
          merged := null;
        end;
      end if;
      if merged is null then
        item := jsonb_build_object(
          'change_id', ch.id, 'table', ch.table_name, 'row_id', ch.row_id, 'kind', item->>'kind',
          'columns', (select coalesce(jsonb_agg(jsonb_build_object('name', c, 'base', ch.base->c, 'current', cur->c,
                                                                    'yours', ch.patch->c) order by c), '[]'::jsonb)
                        from jsonb_array_elements_text(item->'columns') c));
        conflicts := conflicts || jsonb_build_array(item);
        marks := marks || jsonb_build_array(jsonb_build_object('change_id', ch.id, 'status', 'conflict', 'conflict', item));
      end if;
    else
      if item->>'status' = 'merged' then moved := moved + 1; end if;
      if ch.status = 'conflict' and ch.conflict->>'kind' in ('changed', 'gone', 'stale_base') then
        marks := marks || jsonb_build_array(jsonb_build_object('change_id', ch.id, 'status', 'staged'));
        cleared := cleared + 1;
      end if;
    end if;
  end loop;
  if jsonb_array_length(marks) > 0 then perform sandbox_rt.mark(s.id, marks, null); end if;
  return jsonb_build_object('ok', true, 'sandbox_id', s.id, 'state', 'open', 'moved', moved + folded, 'merged', folded,
                            'cleared', cleared, 'conflicts', conflicts);
end $$;
