-- BACKLOG 3.88, slice 11's rebase: bring an open sandbox up to date with the project. Each staged change is checked
-- against its row's latest event, as submit checks it. A change whose row moved only in columns it does not touch is
-- "merged": its read version moves forward to the row's head, so a later submit sees it as clean. A change that meets a
-- real conflict is marked, with the values at stake read as the caller (row security decides what they see), and left
-- where it is for the person or agent to restage. Nothing reaches the project. Drops and deletes nothing.

-- Move every merged change's read version to its row's head, and return the check. Definer, so it reaches the event log
-- and the row heads; the check itself decides which changes move, so a caller cannot move one past a conflict.
CREATE FUNCTION internal.sandbox_rebase_moves(p_sandbox uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
declare
  s public.sandboxes := internal.sandbox_load(p_sandbox);
  checked jsonb;
  item jsonb;
begin
  if s.state <> 'open' then raise exception 'bad_state' using errcode = 'P0001'; end if;
  checked := internal.sandbox_check(s.id);
  for item in select * from jsonb_array_elements(checked) loop
    if item->>'status' = 'merged' then
      update public.sandbox_changes c
         set base_event = h.event_id
        from internal.row_heads h
       where c.id = (item->>'change_id')::bigint and c.sandbox_id = s.id and c.op <> 'insert'
         and h.table_name = c.table_name and h.row_id = c.row_id and h.event_id > c.base_event;
    end if;
  end loop;
  return checked;
end $$;
CREATE FUNCTION sandbox_rt.rebase_moves(p_sandbox uuid) RETURNS jsonb
LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$ select internal.sandbox_rebase_moves(p_sandbox) $$;
REVOKE ALL ON FUNCTION internal.sandbox_rebase_moves(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION sandbox_rt.rebase_moves(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sandbox_rt.rebase_moves(uuid) TO authenticated;

-- Bring it up to date, as the caller: its owner (from the same live agent) while it is open. Returns how many changes
-- moved forward and the conflicts left, each with its columns' read, current and staged values.
CREATE FUNCTION public.sandbox_rebase(p_sandbox uuid) RETURNS jsonb
LANGUAGE plpgsql SET search_path TO '' AS $$
declare
  s public.sandboxes;
  checked jsonb;
  item jsonb;
  ch public.sandbox_changes;
  cur jsonb;
  conflicts jsonb := '[]'::jsonb;
  marks jsonb := '[]'::jsonb;
  moved integer := 0;
begin
  s := sandbox_rt.hold(p_sandbox, 'submit');   -- locked until this call ends: a stage or a submit waits its turn
  checked := sandbox_rt.rebase_moves(s.id);
  for item in select * from jsonb_array_elements(checked) loop
    select * into ch from public.sandbox_changes c where c.id = (item->>'change_id')::bigint;
    if item->>'status' = 'conflict' then
      cur := null;
      begin
        execute format('select to_jsonb(t) from public.%I t where t.id = $1 and t.project_id = $2', item->>'table')
          into cur using ch.row_id, s.project_id;
      exception when others then cur := null;
      end;
      item := jsonb_build_object(
        'change_id', ch.id, 'table', ch.table_name, 'row_id', ch.row_id, 'kind', item->>'kind',
        'columns', (select coalesce(jsonb_agg(jsonb_build_object('name', k, 'base', ch.base->k, 'current', cur->k,
                                                                  'yours', ch.patch->k) order by k), '[]'::jsonb)
                      from jsonb_array_elements_text(item->'columns') k));
      conflicts := conflicts || jsonb_build_array(item);
      marks := marks || jsonb_build_array(jsonb_build_object('change_id', ch.id, 'status', 'conflict', 'conflict', item));
    else
      if item->>'status' = 'merged' then moved := moved + 1; end if;
      if ch.status = 'conflict' then
        marks := marks || jsonb_build_array(jsonb_build_object('change_id', ch.id, 'status', 'staged'));
      end if;
    end if;
  end loop;
  if jsonb_array_length(marks) > 0 then perform sandbox_rt.mark(s.id, marks, null); end if;
  return jsonb_build_object('ok', true, 'sandbox_id', s.id, 'state', 'open', 'moved', moved, 'conflicts', conflicts);
end $$;
REVOKE ALL ON FUNCTION public.sandbox_rebase(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sandbox_rebase(uuid) TO authenticated;
