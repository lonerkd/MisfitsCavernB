-- The casting-tape notice names its project (BACKLOG 3.53), so muting a project mutes it too.
--
-- submit_casting_tape told the link's maker and the owner "A self-tape for <role>" with the link `/studio`, which names no
-- project: `notifications.project_id` (20261212210000) is filled from the link, so the notice could not be muted by project.
-- The link is now `/studio?tab=production&view=cast&project=<id>`, the Cast view of that project. Nothing else changes: the body
-- below is `submit_casting_tape` exactly as 20261215130000 defined it, apart from that one string.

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
        values (r.id, 'casting', 'A self-tape for ' || left(q.character_name, 120), left(name_, 120) || ' sent a tape.', '/studio?tab=production&view=cast&project=' || q.project_id::text);
      end if;
    end loop;
  end if;
end;
$function$;

