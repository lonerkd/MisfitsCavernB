-- The performer's own tapes name their project while the link is open (BACKLOG 4.15).
--
-- my_casting_tapes (20270101061500) returned no project title: a performer who is not on the project cannot read
-- public.projects. But get_casting_tape_request already shows that title to any signed-in person holding an open link
-- (not closed, not expired), and the performer reached their tape through that link. So the list now carries the same
-- title under the same rule: while the tape's link is open, and null once it is closed or has expired, so a performer
-- learns nothing after the link shuts that the link itself would not have shown. (If the team reopens the link by moving
-- its expiry, the title shows again, as the link itself would.) Nothing else changes: the rows are still
-- only the caller's own (auth.uid()), and the character name still resolves through character_id. Drops nothing.

CREATE OR REPLACE FUNCTION public.my_casting_tapes()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc), '[]'::jsonb)
  from (
    select s.id,
           coalesce(c.name, s.character_name) as character_name,
           case when q.revoked_at is null and q.expires_at > now() then p.title end as project_title,
           s.name, s.url, s.note, s.status, s.created_at
    from public.casting_tape_submissions s
    left join public.characters c on c.id = s.character_id and c.project_id = s.project_id
    left join public.casting_tape_requests q on q.id = s.request_id
    left join public.projects p on p.id = q.project_id
    where s.user_id = (select auth.uid())
    order by s.created_at desc
    limit 200
  ) t;
$function$;
REVOKE ALL ON FUNCTION public.my_casting_tapes() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_casting_tapes() TO authenticated;
