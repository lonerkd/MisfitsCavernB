-- The two reorders the offline queue may hold refuse a replay made before a newer change (BACKLOG 3.65, offline queue (2)).
--
-- set_arc_positions (a character's beats) and set_paper_edit (a documentary's paper edit) are the RPCs the offline queue may hold
-- (lib/offline/write-queue.ts, QUEUEABLE_RPCS). A table write replayed from the queue is guarded by updated_at; these two were sent
-- as they were, so a reorder made offline overwrote a newer reorder made online. Each now takes an optional p_made_at: when the
-- queue replays one it passes the moment the change was made, and the call is refused with PT409 (PostgREST answers 409, the queue
-- records "a newer change was kept" and offers Apply mine) if any row it would move was changed after that. A call without it
-- (every online save) behaves exactly as before.
-- character_arcs had no updated_at, so it gains one with the usual trigger. Signatures change (a parameter with a default), so each
-- function is dropped and created again; it stays invoker, with the same grants.
-- Tests: tests/integration/slot-sides-arc-moves.test.ts and tests/integration/transcripts.test.ts ("made offline").

ALTER TABLE public.character_arcs ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
CREATE TRIGGER character_arcs_updated_at BEFORE UPDATE ON public.character_arcs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

DROP FUNCTION public.set_arc_positions(uuid[], integer[]);
CREATE FUNCTION public.set_arc_positions(p_ids uuid[], p_positions integer[], p_made_at timestamptz DEFAULT NULL)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY INVOKER
 SET search_path TO ''
AS $function$
declare
  changed integer;
begin
  if p_ids is null or p_positions is null or cardinality(p_ids) <> cardinality(p_positions) or cardinality(p_ids) = 0 then
    raise exception 'set_arc_positions: ids and positions must be the same non-empty length' using errcode = '22023';
  end if;
  -- A move replayed from the offline queue: refuse it whole if any of its beats changed after it was made.
  if p_made_at is not null and exists (select 1 from public.character_arcs a where a.id = any(p_ids) and a.updated_at > p_made_at) then
    raise exception 'A newer change to these beats was saved after this move was made' using errcode = 'PT409';
  end if;
  update public.character_arcs a
     set position = m.pos
    from unnest(p_ids, p_positions) as m(id, pos)
   where a.id = m.id;
  get diagnostics changed = row_count;
  if changed <> cardinality(p_ids) then
    raise exception 'You cannot change the characters of this project' using errcode = '42501';
  end if;
end;
$function$;
REVOKE ALL ON FUNCTION public.set_arc_positions(uuid[], integer[], timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_arc_positions(uuid[], integer[], timestamptz) TO authenticated;

DROP FUNCTION public.set_paper_edit(uuid, uuid[]);
CREATE FUNCTION public.set_paper_edit(p_project uuid, p_line_ids uuid[], p_made_at timestamptz DEFAULT NULL)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY INVOKER
 SET search_path TO ''
AS $function$
declare
  n integer := coalesce(cardinality(p_line_ids), 0);
  found integer;
begin
  if n > 1000 then
    raise exception 'A paper edit holds at most 1000 selects' using errcode = '22023';
  end if;
  if (select count(distinct x) from unnest(p_line_ids) as x) <> n then
    raise exception 'A line can be in the paper edit once' using errcode = '22023';
  end if;
  select count(*) into found from public.transcript_lines
   where project_id = p_project and id = any(p_line_ids);
  if found <> n then
    raise exception 'Some of those lines are not in this project' using errcode = '22023';
  end if;
  -- An edit replayed from the offline queue: refuse it whole if a line in the paper edit, or one it adds, changed after it was made.
  if p_made_at is not null and exists (
    select 1 from public.transcript_lines t
     where t.project_id = p_project and (t.paper_order is not null or t.id = any(p_line_ids)) and t.updated_at > p_made_at
  ) then
    raise exception 'A newer change to this paper edit was saved after this one was made' using errcode = 'PT409';
  end if;
  update public.transcript_lines t set paper_order = null
   where t.project_id = p_project and t.paper_order is not null and not (t.id = any(p_line_ids));
  update public.transcript_lines t set paper_order = o.ord - 1
    from unnest(p_line_ids) with ordinality as o(id, ord)
   where t.id = o.id and t.project_id = p_project and t.paper_order is distinct from (o.ord - 1)::integer;
end;
$function$;
REVOKE ALL ON FUNCTION public.set_paper_edit(uuid, uuid[], timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_paper_edit(uuid, uuid[], timestamptz) TO authenticated;
