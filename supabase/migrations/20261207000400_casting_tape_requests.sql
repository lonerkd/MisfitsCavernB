-- Casting (4.15 / 3.51): a performer sends their own self-tape.
-- The casting team makes a request link for a role. A performer who opens it signs in (the app's gate), reads the role and the
-- project's title, and pastes a link to their tape (YouTube, Vimeo, a private cloud link): no video is uploaded, so nothing is
-- stored here but the address. The tape lands in a pending list for the role; the team adds the performer to the shortlist (the
-- tape becomes the candidate's reel link) or dismisses it. Nothing a performer sends reaches the shortlist by itself.
--
-- A person who is not on the project never touches a project table directly: they read and write only through the two functions
-- below, each of which needs the exact token of a live (not revoked, not expired) request. Tokens are 244 random bits, read only
-- by whoever holds casting.decide on the project (the table's SELECT policy), never listed to anyone else.
-- Apply from this file exactly as written.

CREATE TABLE public.casting_tape_requests (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  character_name text NOT NULL CHECK (char_length(btrim(character_name)) BETWEEN 1 AND 200),
  token text NOT NULL DEFAULT (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')) UNIQUE,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
  revoked_at timestamptz,
  created_by uuid DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT casting_tape_requests_id_project_key UNIQUE (id, project_id)
);
CREATE INDEX casting_tape_requests_project_idx ON public.casting_tape_requests USING btree (project_id, character_name);
CREATE INDEX casting_tape_requests_created_by_idx ON public.casting_tape_requests USING btree (created_by);

CREATE TABLE public.casting_tape_submissions (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  request_id uuid NOT NULL,
  project_id uuid NOT NULL,
  character_name text NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  url text NOT NULL CHECK (url ~* '^https?://[^[:space:]]+$' AND char_length(url) <= 2000),
  note text CHECK (note IS NULL OR char_length(note) <= 1000),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'accepted', 'dismissed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT casting_tape_submissions_request_fkey FOREIGN KEY (request_id, project_id)
    REFERENCES public.casting_tape_requests(id, project_id) ON DELETE CASCADE,
  CONSTRAINT casting_tape_submissions_one_per_person UNIQUE (request_id, user_id)
);
CREATE INDEX casting_tape_submissions_request_project_idx ON public.casting_tape_submissions USING btree (request_id, project_id);
CREATE INDEX casting_tape_submissions_project_idx ON public.casting_tape_submissions USING btree (project_id, character_name, status);
CREATE INDEX casting_tape_submissions_user_idx ON public.casting_tape_submissions USING btree (user_id);
CREATE TRIGGER casting_tape_submissions_touch BEFORE UPDATE ON public.casting_tape_submissions
  FOR EACH ROW EXECUTE FUNCTION internal.ad_touch_updated_at();

ALTER TABLE public.casting_tape_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "casting_tape_requests view" ON public.casting_tape_requests FOR SELECT TO authenticated
  USING (internal.has_capability(project_id, 'casting.decide'));
CREATE POLICY "casting_tape_requests add" ON public.casting_tape_requests FOR INSERT TO authenticated
  WITH CHECK (internal.has_capability(project_id, 'casting.decide') AND created_by = (select auth.uid()));
CREATE POLICY "casting_tape_requests change" ON public.casting_tape_requests FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'casting.decide'))
  WITH CHECK (internal.has_capability(project_id, 'casting.decide'));
CREATE POLICY "casting_tape_requests remove" ON public.casting_tape_requests FOR DELETE TO authenticated
  USING (internal.has_capability(project_id, 'casting.decide'));
REVOKE ALL ON public.casting_tape_requests FROM anon, authenticated;
GRANT SELECT, DELETE ON public.casting_tape_requests TO authenticated;
GRANT INSERT (project_id, character_name, expires_at) ON public.casting_tape_requests TO authenticated;
GRANT UPDATE (revoked_at, expires_at) ON public.casting_tape_requests TO authenticated;

ALTER TABLE public.casting_tape_submissions ENABLE ROW LEVEL SECURITY;
-- Read: the casting team, and a performer their own. Write: only the functions below add or change what a performer sent;
-- the team changes only the status; the team removes any, a performer withdraws their own.
CREATE POLICY "casting_tape_submissions view" ON public.casting_tape_submissions FOR SELECT TO authenticated
  USING (internal.has_capability(project_id, 'casting.read') OR user_id = (select auth.uid()));
CREATE POLICY "casting_tape_submissions decide" ON public.casting_tape_submissions FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'casting.decide'))
  WITH CHECK (internal.has_capability(project_id, 'casting.decide'));
CREATE POLICY "casting_tape_submissions remove" ON public.casting_tape_submissions FOR DELETE TO authenticated
  USING (internal.has_capability(project_id, 'casting.decide') OR user_id = (select auth.uid()));
REVOKE ALL ON public.casting_tape_submissions FROM anon, authenticated;
GRANT SELECT, DELETE ON public.casting_tape_submissions TO authenticated;
GRANT UPDATE (status) ON public.casting_tape_submissions TO authenticated;

-- What a performer sees when they open a link: the role, the project's title, and their own earlier tape. An unknown, revoked or
-- expired token all answer the same (null). Signed-in only.
CREATE FUNCTION public.get_casting_tape_request(p_token text)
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
  select q.id, q.character_name, p.title, q.expires_at into r
  from public.casting_tape_requests q join public.projects p on p.id = q.project_id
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

-- A performer sends (or, while the team has not looked at it, replaces) their tape. Raises a plain sentence when it cannot.
CREATE FUNCTION public.submit_casting_tape(p_token text, p_name text, p_url text, p_note text DEFAULT NULL)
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
  select id, project_id, character_name, created_by into q
  from public.casting_tape_requests
  where token = p_token and revoked_at is null and expires_at > now();
  if not found then raise exception 'This link is not open any more' using errcode = 'P0001'; end if;
  if char_length(name_) not between 1 and 120 then raise exception 'Give your name (up to 120 characters)' using errcode = '22023'; end if;
  if url_ !~* '^https?://[^[:space:]]+$' or char_length(url_) > 2000 then raise exception 'The tape must be a web link starting with http:// or https://' using errcode = '22023'; end if;
  if note_ is not null and char_length(note_) > 1000 then raise exception 'Keep the note under 1000 characters' using errcode = '22023'; end if;
  if (select count(*) from public.casting_tape_submissions where request_id = q.id) >= 300
     and not exists (select 1 from public.casting_tape_submissions where request_id = q.id and user_id = me) then
    raise exception 'This role is not taking more tapes' using errcode = 'P0001';
  end if;

  insert into public.casting_tape_submissions (request_id, project_id, character_name, user_id, name, url, note)
  values (q.id, q.project_id, q.character_name, me, name_, url_, note_)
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

REVOKE ALL ON FUNCTION public.get_casting_tape_request(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_casting_tape_request(text) TO authenticated;
REVOKE ALL ON FUNCTION public.submit_casting_tape(text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_casting_tape(text, text, text, text) TO authenticated;

-- The team adds a received tape to the role's shortlist and marks it accepted in one step. SECURITY INVOKER: the caller's own
-- rights decide (casting.read to see it, casting.decide to add a candidate and change the status), so it widens nothing.
CREATE FUNCTION public.accept_casting_tape(p_submission uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  s record;
  cand uuid;
begin
  select id, project_id, character_name, user_id, name, url, note, status into s
  from public.casting_tape_submissions where id = p_submission for update;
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
REVOKE ALL ON FUNCTION public.accept_casting_tape(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_casting_tape(uuid) TO authenticated;
