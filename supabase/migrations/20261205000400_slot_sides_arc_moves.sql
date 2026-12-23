-- Two small casting and character fixes (wishlist 4.15, 4.8).
--
-- 1. Per-slot sides: each audition slot can say which scenes or pages that candidate reads ("12, 14A", "pp. 3-5"). Same
--    rights as the slot's other fields (the casting.decide capability), printed on the audition day and sent with the
--    candidate's notice.
--
-- 2. Moving an arc beat in one write. A move used to be two updates (swap two positions), so a failure on the second left a
--    tie. set_arc_positions applies every position of a move in one statement, as the caller (row security applies, so
--    someone who cannot shape the characters changes nothing) and refuses unless every named beat was changed.

alter table public.casting_audition_slots
  add column sides text constraint casting_audition_slots_sides_len check (char_length(sides) <= 200);

create function public.set_arc_positions(p_ids uuid[], p_positions integer[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  changed integer;
begin
  if p_ids is null or p_positions is null or cardinality(p_ids) <> cardinality(p_positions) or cardinality(p_ids) = 0 then
    raise exception 'set_arc_positions: ids and positions must be the same non-empty length' using errcode = '22023';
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
$$;

revoke execute on function public.set_arc_positions(uuid[], integer[]) from public, anon;
grant execute on function public.set_arc_positions(uuid[], integer[]) to authenticated;
