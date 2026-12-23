-- The film graph, casting: an audition and a casting decision are of a character.
--
-- The last two name-keyed casting tables, in the pattern of casting notes and candidates
-- (20261126000100) and calls (20261102100000). casting_auditions.character_name and
-- casting_history.character_name stay; character_id is the link the board reads by, so an
-- audition follows its character through a rename and the history of a role is found by id,
-- not by how the name was typed. RLS is untouched: every policy on both tables keys on
-- project_id, so the new column inherits them.
--
-- The two differ on purpose:
-- * An audition is a plan: a rename relabels it (the creator UPDATE policy it already has lets
--   the rename trigger, which runs as whoever renames, carry it).
-- * A history row is a record: it keeps the name it was written under (the table has no UPDATE
--   policy and gets none — a log is not rewritten), and the board shows the linked character's
--   current name beside it. Its link is set once, when the row is written.

ALTER TABLE public.casting_auditions
  ADD COLUMN character_id uuid,
  ADD CONSTRAINT casting_auditions_character_fkey FOREIGN KEY (character_id, project_id)
    REFERENCES public.characters(id, project_id) ON DELETE SET NULL (character_id);
CREATE INDEX casting_auditions_character_idx ON public.casting_auditions USING btree (character_id, project_id);

ALTER TABLE public.casting_history
  ADD COLUMN character_id uuid,
  ADD CONSTRAINT casting_history_character_fkey FOREIGN KEY (character_id, project_id)
    REFERENCES public.characters(id, project_id) ON DELETE SET NULL (character_id);
CREATE INDEX casting_history_character_idx ON public.casting_history USING btree (character_id, project_id);

-- What's already there: characters for any name an audition or a decision uses, then the links.
-- A name that is blank or longer than a character name may be (200) cannot be a character:
-- those rows keep character_id null and keep their name — nothing is deleted or rewritten,
-- and readers fall back to the name for an unlinked row.
INSERT INTO public.characters (project_id, name)
SELECT DISTINCT project_id, upper(btrim(character_name)) FROM public.casting_auditions
WHERE btrim(character_name) <> '' AND char_length(upper(btrim(character_name))) <= 200
UNION
SELECT DISTINCT project_id, upper(btrim(character_name)) FROM public.casting_history
WHERE btrim(character_name) <> '' AND char_length(upper(btrim(character_name))) <= 200
ON CONFLICT (project_id, name) DO NOTHING;

-- Filled with the tables' own triggers off, so no row looks edited.
ALTER TABLE public.casting_auditions DISABLE TRIGGER USER;
UPDATE public.casting_auditions k SET character_id = c.id
FROM public.characters c
WHERE c.project_id = k.project_id AND c.name = upper(btrim(k.character_name));
ALTER TABLE public.casting_auditions ENABLE TRIGGER USER;

ALTER TABLE public.casting_history DISABLE TRIGGER USER;
UPDATE public.casting_history k SET character_id = c.id
FROM public.characters c
WHERE c.project_id = k.project_id AND c.name = upper(btrim(k.character_name));
ALTER TABLE public.casting_history ENABLE TRIGGER USER;

-- An audition for a name is an audition for that character (made if new).
CREATE FUNCTION internal.casting_auditions_link_character()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_name text := upper(btrim(coalesce(new.character_name, '')));
begin
  -- Unlinking is allowed (the foreign key does it when a character is removed): only a link that
  -- names a character, or a changed name, is made to agree with the name.
  if tg_op = 'UPDATE' and new.character_id is null and new.character_name is not distinct from old.character_name then
    return new;
  end if;
  -- A row written with a character id that is this project's character is of that character, whatever name the writer typed (a tab that
  -- still shows a name since renamed): the id is the truth, the name is brought in line. Without this a stale name would make a new
  -- character of the old name.
  if tg_op = 'INSERT' and new.character_id is not null then
    select name into v_name from public.characters where id = new.character_id and project_id = new.project_id;
    if v_name is not null then
      new.character_name := v_name;
      return new;
    end if;
    v_name := upper(btrim(coalesce(new.character_name, '')));
  end if;
  if v_name = '' or char_length(v_name) > 200 then
    new.character_id := null;
    return new;
  end if;
  select id into new.character_id from public.characters where project_id = new.project_id and name = v_name;
  if new.character_id is null then
    insert into public.characters (project_id, name) values (new.project_id, v_name)
    on conflict (project_id, name) do nothing;
    select id into new.character_id from public.characters where project_id = new.project_id and name = v_name;
  end if;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.casting_auditions_link_character() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER casting_auditions_link_character BEFORE INSERT OR UPDATE OF character_name, character_id ON public.casting_auditions
  FOR EACH ROW EXECUTE FUNCTION internal.casting_auditions_link_character();

-- A decision about a name is a decision about that character, linked when it is written. A
-- history row is never updated (no UPDATE policy), so the trigger runs on INSERT only.
CREATE FUNCTION internal.casting_history_link_character()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_name text := upper(btrim(coalesce(new.character_name, '')));
begin
  -- A decision written with this project's character id is about that character, even if the name typed is one since renamed (the log
  -- keeps the name it was written under; the board shows the current one beside it). Without this a stale name would make a new character.
  if new.character_id is not null and exists (select 1 from public.characters where id = new.character_id and project_id = new.project_id) then
    return new;
  end if;
  if v_name = '' or char_length(v_name) > 200 then
    new.character_id := null;
    return new;
  end if;
  select id into new.character_id from public.characters where project_id = new.project_id and name = v_name;
  if new.character_id is null then
    insert into public.characters (project_id, name) values (new.project_id, v_name)
    on conflict (project_id, name) do nothing;
    select id into new.character_id from public.characters where project_id = new.project_id and name = v_name;
  end if;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.casting_history_link_character() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER casting_history_link_character BEFORE INSERT ON public.casting_history
  FOR EACH ROW EXECUTE FUNCTION internal.casting_history_link_character();

-- Renaming a character renames it in its auditions too (as it does in castings, notes,
-- candidates and calls). History keeps the name it was written under; see above.
-- Definer rights as since 20261127000100: crew who may rename a character must carry the name onto
-- the creator-only rows (notes, candidates, auditions) too; it only touches rows linked by character_id.
CREATE OR REPLACE FUNCTION internal.characters_rename()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  update public.character_castings set character_name = new.name where character_id = new.id;
  update public.casting_notes set character_name = new.name where character_id = new.id;
  update public.casting_candidates set character_name = new.name where character_id = new.id;
  update public.casting_auditions set character_name = new.name where character_id = new.id;
  -- One call per name per sheet is unique, and two calls typed 'Maya' and 'MAYA' both link to this
  -- character: rename one per sheet, and leave a call alone if its sheet already has the new name.
  -- The link (character_id) is the truth; the text on a left-alone call is just older.
  update public.call_sheet_calls k set character_name = new.name
  where k.id in (select distinct on (call_sheet_id) id from public.call_sheet_calls where character_id = new.id order by call_sheet_id, id)
    and not exists (select 1 from public.call_sheet_calls o where o.call_sheet_id = k.call_sheet_id and o.character_name = new.name and o.id <> k.id);
  return null;
end;
$function$;
