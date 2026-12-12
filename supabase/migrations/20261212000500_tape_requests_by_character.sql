-- Self-tape requests and the tapes sent to them are of a character, so a rename carries them (BACKLOG 3.65, #1065/#1068).
--
-- casting_tape_requests and casting_tape_submissions (20261207000400) carried only character_name, and the board reads
-- them by name: renaming a character left its links and tapes under the old name, out of sight. Same pattern as casting
-- notes and candidates (20261126000100): a character_id linked from the name by a trigger (a character is made if the
-- name is new), filled for the rows already there, and internal.characters_rename carries the new name to every linked
-- row, so reading by name stays right after a rename. character_name stays what the performer's page and the board show.
-- RLS untouched: every policy keys on project_id. No new grants: the link is set by the trigger, never by a client
-- (requests grant INSERT on project_id, character_name, expires_at only; submissions are written only by
-- submit_casting_tape). Persona test: tests/integration/casting-tape-requests.test.ts ("a rename").

ALTER TABLE public.casting_tape_requests
  ADD COLUMN character_id uuid,
  ADD CONSTRAINT casting_tape_requests_character_fkey FOREIGN KEY (character_id, project_id)
    REFERENCES public.characters(id, project_id) ON DELETE SET NULL (character_id);
CREATE INDEX casting_tape_requests_character_idx ON public.casting_tape_requests USING btree (character_id, project_id);

ALTER TABLE public.casting_tape_submissions
  ADD COLUMN character_id uuid,
  ADD CONSTRAINT casting_tape_submissions_character_fkey FOREIGN KEY (character_id, project_id)
    REFERENCES public.characters(id, project_id) ON DELETE SET NULL (character_id);
CREATE INDEX casting_tape_submissions_character_idx ON public.casting_tape_submissions USING btree (character_id, project_id);

-- What is already there: characters for any name a request uses, then the links, with the tables' own triggers off so
-- no row looks edited. A blank or over-long name keeps character_id null and its name.
INSERT INTO public.characters (project_id, name)
SELECT DISTINCT project_id, upper(btrim(character_name)) FROM public.casting_tape_requests
WHERE btrim(character_name) <> '' AND char_length(upper(btrim(character_name))) <= 200
ON CONFLICT (project_id, name) DO NOTHING;

ALTER TABLE public.casting_tape_requests DISABLE TRIGGER USER;
UPDATE public.casting_tape_requests k SET character_id = c.id
FROM public.characters c
WHERE c.project_id = k.project_id AND c.name = upper(btrim(k.character_name));
ALTER TABLE public.casting_tape_requests ENABLE TRIGGER USER;

ALTER TABLE public.casting_tape_submissions DISABLE TRIGGER USER;
UPDATE public.casting_tape_submissions k SET character_id = c.id
FROM public.characters c
WHERE c.project_id = k.project_id AND c.name = upper(btrim(k.character_name));
ALTER TABLE public.casting_tape_submissions ENABLE TRIGGER USER;

-- A request or a tape for a name is for that character (made if new). One function for both tables: each has
-- project_id, character_name and character_id.
CREATE FUNCTION internal.casting_tapes_link_character()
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
REVOKE ALL ON FUNCTION internal.casting_tapes_link_character() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER casting_tape_requests_link_character BEFORE INSERT OR UPDATE OF character_name, character_id ON public.casting_tape_requests
  FOR EACH ROW EXECUTE FUNCTION internal.casting_tapes_link_character();
CREATE TRIGGER casting_tape_submissions_link_character BEFORE INSERT OR UPDATE OF character_name, character_id ON public.casting_tape_submissions
  FOR EACH ROW EXECUTE FUNCTION internal.casting_tapes_link_character();

-- Renaming a character renames it in its tape requests and tapes too. The body is the one in 20261127000800 plus those
-- two lines (same name, owner, SECURITY DEFINER and search_path: on the definer allowlist).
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
  update public.casting_tape_requests set character_name = new.name where character_id = new.id;
  update public.casting_tape_submissions set character_name = new.name where character_id = new.id;
  -- One call per name per sheet is unique, and two calls typed 'Maya' and 'MAYA' both link to this
  -- character: rename one per sheet, and leave a call alone if its sheet already has the new name.
  -- The link (character_id) is the truth; the text on a left-alone call is just older.
  update public.call_sheet_calls k set character_name = new.name
  where k.id in (select distinct on (call_sheet_id) id from public.call_sheet_calls where character_id = new.id order by call_sheet_id, id)
    and not exists (select 1 from public.call_sheet_calls o where o.call_sheet_id = k.call_sheet_id and o.character_name = new.name and o.id <> k.id);
  return null;
end;
$function$;
