-- Characters (4.8, slice 2): richer cards. The bible's own fields (full name, age, description,
-- backstory, motivation, arc) stay on script_characters; the structured craft fields a writer
-- reaches for (occupation, want, need, flaw, fear, voice) live in one row per character here.
-- One row per saved character (the same row the look-board hangs on, script_characters.id).
-- project_id is kept consistent with the character's script by the write policies.
-- Read: anyone who can access the project. Write: whoever can shape it (owner, crew who shape).

create table public.character_cards (
  character_id uuid primary key references public.script_characters(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  occupation text check (occupation is null or char_length(occupation) <= 200),
  want text check (want is null or char_length(want) <= 1000),
  need text check (need is null or char_length(need) <= 1000),
  flaw text check (flaw is null or char_length(flaw) <= 1000),
  fear text check (fear is null or char_length(fear) <= 1000),
  voice_notes text check (voice_notes is null or char_length(voice_notes) <= 2000),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create index character_cards_project_idx on public.character_cards using btree (project_id);
create index character_cards_updated_by_idx on public.character_cards using btree (updated_by);

alter table public.character_cards enable row level security;

create policy "character_cards view" on public.character_cards for select to authenticated
  using (internal.can_access_project(project_id));

create policy "character_cards insert" on public.character_cards for insert to authenticated
  with check (
    internal.can_shape_project(project_id)
    and updated_by = (select auth.uid())
    and exists (
      select 1 from public.script_characters c join public.scripts s on s.id = c.script_id
      where c.id = character_cards.character_id and s.project_id = character_cards.project_id
    )
  );

create policy "character_cards update" on public.character_cards for update to authenticated
  using (internal.can_shape_project(project_id))
  with check (
    internal.can_shape_project(project_id)
    and updated_by = (select auth.uid())
    and exists (
      select 1 from public.script_characters c join public.scripts s on s.id = c.script_id
      where c.id = character_cards.character_id and s.project_id = character_cards.project_id
    )
  );

create policy "character_cards delete" on public.character_cards for delete to authenticated
  using (internal.can_shape_project(project_id));
