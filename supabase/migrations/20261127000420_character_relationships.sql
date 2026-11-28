-- Characters (4.8): named relationships beside the ones derived from who talks to whom
-- ("sister of", "rival", "mentor"). One row per character and other character; both must
-- belong to the project. Read: anyone who can access the project. Write: whoever can shape it.

create table public.character_relationships (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.script_characters(id) on delete cascade,
  other_id uuid not null references public.script_characters(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  kind text not null check (char_length(btrim(kind)) between 1 and 60),
  note text check (note is null or char_length(note) <= 500),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint character_relationships_distinct check (character_id <> other_id),
  constraint character_relationships_pair_key unique (character_id, other_id)
);

create index character_relationships_other_idx on public.character_relationships using btree (other_id);
create index character_relationships_project_idx on public.character_relationships using btree (project_id);
create index character_relationships_created_by_idx on public.character_relationships using btree (created_by);

alter table public.character_relationships enable row level security;

create policy "character_relationships view" on public.character_relationships for select to authenticated
  using (internal.can_access_project(project_id));

create policy "character_relationships insert" on public.character_relationships for insert to authenticated
  with check (
    internal.can_shape_project(project_id)
    and created_by = (select auth.uid())
    and (select count(*) from public.script_characters c join public.scripts s on s.id = c.script_id
         where c.id in (character_relationships.character_id, character_relationships.other_id)
           and s.project_id = character_relationships.project_id) = 2
  );

create policy "character_relationships update" on public.character_relationships for update to authenticated
  using (internal.can_shape_project(project_id))
  with check (
    internal.can_shape_project(project_id)
    and (select count(*) from public.script_characters c join public.scripts s on s.id = c.script_id
         where c.id in (character_relationships.character_id, character_relationships.other_id)
           and s.project_id = character_relationships.project_id) = 2
  );

create policy "character_relationships delete" on public.character_relationships for delete to authenticated
  using (internal.can_shape_project(project_id));

-- One relationship per pair of characters, whichever way round it was written (A to B and B to A are the same pair).
create unique index character_relationships_unordered_pair_key on public.character_relationships
  using btree (least(character_id, other_id), greatest(character_id, other_id));

create function internal.character_relationships_keep_author()
 returns trigger
 language plpgsql
 set search_path to ''
as $function$
begin
  new.created_by := old.created_by;
  return new;
end;
$function$;
revoke all on function internal.character_relationships_keep_author() from public, anon, authenticated;
create trigger character_relationships_keep_author before update on public.character_relationships
  for each row execute function internal.character_relationships_keep_author();
