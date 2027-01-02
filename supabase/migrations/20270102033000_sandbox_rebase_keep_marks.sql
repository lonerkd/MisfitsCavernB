-- BACKLOG 3.88, the rebase's review (after 20270102031500, which is applied): bringing a sandbox up to date clears only
-- the conflict marks the check itself can find again (changed, gone, stale base). A mark only an apply finds (a
-- duplicate, a refused value, a missing target, a refused row, a busy project) stays, so the draft still says why it
-- will fail. It also says how many marks it cleared, takes the sandbox's lock on every path in, and counts as activity,
-- so a draft kept current does not expire. Replaces two function bodies; drops and deletes nothing.

CREATE OR REPLACE FUNCTION internal.sandbox_rebase_moves(p_sandbox uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
declare
  s public.sandboxes := internal.sandbox_load(p_sandbox);
  checked jsonb;
  item jsonb;
begin
  select * into s from public.sandboxes x where x.id = s.id for update;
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
  update public.sandboxes set expires_at = now() + interval '14 days' where id = s.id;
  return checked;
end $$;

CREATE OR REPLACE FUNCTION public.sandbox_rebase(p_sandbox uuid) RETURNS jsonb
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
  cleared integer := 0;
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
      if ch.status = 'conflict' and ch.conflict->>'kind' in ('changed', 'gone', 'stale_base') then
        marks := marks || jsonb_build_array(jsonb_build_object('change_id', ch.id, 'status', 'staged'));
        cleared := cleared + 1;
      end if;
    end if;
  end loop;
  if jsonb_array_length(marks) > 0 then perform sandbox_rt.mark(s.id, marks, null); end if;
  return jsonb_build_object('ok', true, 'sandbox_id', s.id, 'state', 'open', 'moved', moved, 'cleared', cleared,
                            'conflicts', conflicts);
end $$;
