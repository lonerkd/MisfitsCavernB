-- Characters (4.8, slice 2): the arc timeline. An ordered list of beats per character
-- (where they start, what turns them, where they end), each with an optional scene reference.
-- Read: anyone who can access the project. Write: whoever can shape it.

create table public.character_arcs (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.script_characters(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  position integer not null default 0,
  label text not null check (char_length(btrim(label)) between 1 and 200),
  note text check (note is null or char_length(note) <= 1000),
  scene_ref text check (scene_ref is null or char_length(scene_ref) <= 60),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index character_arcs_character_idx on public.character_arcs using btree (character_id, position);
create index character_arcs_project_idx on public.character_arcs using btree (project_id);
create index character_arcs_created_by_idx on public.character_arcs using btree (created_by);

alter table public.character_arcs enable row level security;

create policy "character_arcs view" on public.character_arcs for select to authenticated
  using (internal.can_access_project(project_id));

create policy "character_arcs insert" on public.character_arcs for insert to authenticated
  with check (
    internal.can_shape_project(project_id)
    and created_by = (select auth.uid())
    and exists (
      select 1 from public.script_characters c join public.scripts s on s.id = c.script_id
      where c.id = character_arcs.character_id and s.project_id = character_arcs.project_id
    )
  );

create policy "character_arcs update" on public.character_arcs for update to authenticated
  using (internal.can_shape_project(project_id))
  with check (
    internal.can_shape_project(project_id)
    and exists (
      select 1 from public.script_characters c join public.scripts s on s.id = c.script_id
      where c.id = character_arcs.character_id and s.project_id = character_arcs.project_id
    )
  );

create policy "character_arcs delete" on public.character_arcs for delete to authenticated
  using (internal.can_shape_project(project_id));

-- Who wrote a beat never changes: an update cannot move authorship (review of 2026-11-27).
create function internal.character_arcs_keep_author()
 returns trigger
 language plpgsql
 set search_path to ''
as $function$
begin
  new.created_by := old.created_by;
  return new;
end;
$function$;
revoke all on function internal.character_arcs_keep_author() from public, anon, authenticated;
create trigger character_arcs_keep_author before update on public.character_arcs
  for each row execute function internal.character_arcs_keep_author();
