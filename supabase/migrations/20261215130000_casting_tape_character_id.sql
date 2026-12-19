-- Casting (4.15 / 3.65): a self-tape request and a tape sent to it belong to a character, not to how its name was typed.
-- A note and a candidate got `character_id` in 20261126000100; the tape requests (20261207000400) were built later with only
-- `character_name`, so renaming a character left its request links and received tapes under the old name (the role's shortlist
-- looks them up by the new one) and accepting a tape put a candidate under the old name, which made a second, ghost character.
--
-- `character_id` is added to both tables with the same composite foreign key as notes and candidates (a removed character
-- leaves the row, unlinked, with its name). Rows already there are linked to the character of the same name when there is one;
-- no character is created and nothing is rewritten. A new request is linked by its name (only to a character that exists:
-- a casting director who cannot add characters never has to). A submission takes its request's link.
-- Readers key on the id and fall back to the name for an unlinked row; the three functions below say the character's current
-- name (a rename needs no propagation, and no new SECURITY DEFINER function or grant is added: the same three functions,
-- redefined, with the same signatures and the same grants).
-- Apply from this file exactly as written.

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

-- What is already there, linked by name, with the tables' own triggers off so no row looks edited.
ALTER TABLE public.casting_tape_requests DISABLE TRIGGER USER;
UPDATE public.casting_tape_requests k SET character_id = c.id
FROM public.characters c
WHERE c.project_id = k.project_id AND c.name = upper(btrim(k.character_name));
ALTER TABLE public.casting_tape_requests ENABLE TRIGGER USER;

ALTER TABLE public.casting_tape_submissions DISABLE TRIGGER USER;
UPDATE public.casting_tape_submissions k SET character_id = q.character_id
FROM public.casting_tape_requests q
WHERE q.id = k.request_id AND q.project_id = k.project_id AND q.character_id IS NOT NULL;
ALTER TABLE public.casting_tape_submissions ENABLE TRIGGER USER;

-- A request for a name is a request for that character, when there is one.
CREATE FUNCTION internal.casting_tape_requests_link_character()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  -- Unlinking is allowed (the foreign key does it when a character is removed): only a link that names a
  -- character, or a changed name, is made to agree with the name.
  if tg_op = 'UPDATE' and new.character_id is null and new.character_name is not distinct from old.character_name then
    return new;
  end if;
  select id into new.character_id from public.characters
   where project_id = new.project_id and name = upper(btrim(coalesce(new.character_name, '')));
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.casting_tape_requests_link_character() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER casting_tape_requests_link_character BEFORE INSERT OR UPDATE OF character_name, character_id ON public.casting_tape_requests
  FOR EACH ROW EXECUTE FUNCTION internal.casting_tape_requests_link_character();

CREATE OR REPLACE FUNCTION public.get_casting_tape_request(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r record;
  mine record;
  me uuid := (select auth.uid());
begin
  if me is null or p_token is null or char_length(p_token) not between 32 and 128 then return null; end if;
  select q.id, coalesce(c.name, q.character_name) as character_name, p.title, q.expires_at into r
  from public.casting_tape_requests q
  join public.projects p on p.id = q.project_id
  left join public.characters c on c.id = q.character_id and c.project_id = q.project_id
  where q.token = p_token and q.revoked_at is null and q.expires_at > now();
  if not found then return null; end if;
  select s.name, s.url, s.note, s.status into mine
  from public.casting_tape_submissions s where s.request_id = r.id and s.user_id = me;
  return jsonb_build_object(
    'character_name', r.character_name,
    'project_title', r.title,
    'expires_at', r.expires_at,
    'mine', case when mine.url is null then null
      else jsonb_build_object('name', mine.name, 'url', mine.url, 'note', mine.note, 'status', mine.status) end
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.submit_casting_tape(p_token text, p_name text, p_url text, p_note text DEFAULT NULL)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := (select auth.uid());
  q record;
  name_ text := btrim(coalesce(p_name, ''));
  url_ text := btrim(coalesce(p_url, ''));
  note_ text := nullif(btrim(coalesce(p_note, '')), '');
  fresh boolean;
  r record;
begin
  if me is null then raise exception 'Sign in to send your tape' using errcode = '28000'; end if;
  if p_token is null or char_length(p_token) not between 32 and 128 then raise exception 'This link is not open any more' using errcode = 'P0001'; end if;
  select q0.id, q0.project_id, q0.character_id, coalesce(c.name, q0.character_name) as character_name, q0.created_by into q
  from public.casting_tape_requests q0
  left join public.characters c on c.id = q0.character_id and c.project_id = q0.project_id
  where q0.token = p_token and q0.revoked_at is null and q0.expires_at > now();
  if not found then raise exception 'This link is not open any more' using errcode = 'P0001'; end if;
  if char_length(name_) not between 1 and 120 then raise exception 'Give your name (up to 120 characters)' using errcode = '22023'; end if;
  if url_ !~* '^https?://[^[:space:]]+$' or char_length(url_) > 2000 then raise exception 'The tape must be a web link starting with http:// or https://' using errcode = '22023'; end if;
  if note_ is not null and char_length(note_) > 1000 then raise exception 'Keep the note under 1000 characters' using errcode = '22023'; end if;
  if (select count(*) from public.casting_tape_submissions where request_id = q.id) >= 300
     and not exists (select 1 from public.casting_tape_submissions where request_id = q.id and user_id = me) then
    raise exception 'This role is not taking more tapes' using errcode = 'P0001';
  end if;

  insert into public.casting_tape_submissions (request_id, project_id, character_id, character_name, user_id, name, url, note)
  values (q.id, q.project_id, q.character_id, q.character_name, me, name_, url_, note_)
  on conflict (request_id, user_id) do update
    set name = excluded.name, url = excluded.url, note = excluded.note
    where public.casting_tape_submissions.status = 'new'
  returning (xmax = 0) into fresh;
  if not found then raise exception 'The casting team has already looked at your tape' using errcode = 'P0001'; end if;

  -- Tell the person who made the link and the project's owner, once per new tape (not per replacement), at most 5 in 10 minutes.
  if fresh then
    for r in
      select u.id from (
        select q.created_by as id
        union
        select creator_id from public.projects where id = q.project_id
      ) u where u.id is not null and u.id <> me order by u.id
    loop
      perform pg_advisory_xact_lock(hashtextextended('casting_tape:' || r.id::text, 0));
      if (select count(*) from public.notifications n
           where n.user_id = r.id and n.type = 'casting' and n.created_at > now() - interval '10 minutes') < 5 then
        insert into public.notifications (user_id, type, title, body, link)
        values (r.id, 'casting', 'A self-tape for ' || left(q.character_name, 120), left(name_, 120) || ' sent a tape.', '/studio');
      end if;
    end loop;
  end if;
end;
$function$;

CREATE OR REPLACE FUNCTION public.accept_casting_tape(p_submission uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  s record;
  cand uuid;
begin
  -- The role's current name, by the link: a character renamed since the tape was sent gets the candidate under its new name,
  -- not a second character under the old one.
  select k.id, k.project_id, coalesce(c.name, k.character_name) as character_name, k.user_id, k.name, k.url, k.note, k.status into s
  from public.casting_tape_submissions k
  left join public.characters c on c.id = k.character_id and c.project_id = k.project_id
  where k.id = p_submission for update of k;
  if not found then raise exception 'That tape is not there any more' using errcode = 'P0002'; end if;
  if s.status = 'accepted' then raise exception 'That tape is already on the shortlist' using errcode = 'P0001'; end if;
  insert into public.casting_candidates (project_id, character_name, name, user_id, reel_url, note, created_by)
  values (s.project_id, s.character_name, s.name, s.user_id, s.url, s.note, (select auth.uid()))
  returning id into cand;
  update public.casting_tape_submissions set status = 'accepted' where id = s.id;
  if not found then raise exception 'You cannot decide casting on this project' using errcode = '42501'; end if;
  return cand;
end;
$function$;
