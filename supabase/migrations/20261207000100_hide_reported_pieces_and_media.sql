-- Moderation (BACKLOG 3.14): an admin can hide a reported portfolio piece or media item.
--
-- 20261129000100 let anyone signed in report a piece or a media item but left "hide" refused for them, so a report of
-- stolen work could be read and the author suspended, but the thing stayed up. Now it can come down, as a state on the thing
-- (columns, the same shape as a hidden job), obeyed by every reader, nothing deleted:
--   * a hidden portfolio piece is read by its owner only (they see why); the public page, a share link, the directory, the
--     credits link and the recent-work strip all leave it out. Its media and blocks follow it (their policies ask the piece).
--   * a hidden media item is read by the person who added it and the project's owner only (crew lose it from the library and
--     the file's storage policy too); it leaves the share link, the public showcase and a shared board or lookbook. Hiding takes
--     it off the share link, and nobody but an admin can share or un-hide it.
--   * an admin still reads either through admin_reported_item (the table policies do not widen: an admin cannot browse a
--     private piece or a project's library).
-- admin_hide_content and admin_report_target learn the two kinds; the queue's Hide button follows (lib/supabase/reports.ts).
-- Apply from this file exactly as written.

-- ── Columns ─────────────────────────────────────────────────────────────
ALTER TABLE public.portfolio_projects
  ADD COLUMN hidden_at timestamp with time zone,
  ADD COLUMN hidden_by uuid,
  ADD COLUMN hidden_reason text,
  ADD CONSTRAINT portfolio_projects_hidden_by_fkey FOREIGN KEY (hidden_by) REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD CONSTRAINT portfolio_projects_hidden_reason_check CHECK (hidden_reason IS NULL OR char_length(hidden_reason) <= 500);
ALTER TABLE public.media
  ADD COLUMN hidden_at timestamp with time zone,
  ADD COLUMN hidden_by uuid,
  ADD COLUMN hidden_reason text,
  ADD CONSTRAINT media_hidden_by_fkey FOREIGN KEY (hidden_by) REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD CONSTRAINT media_hidden_reason_check CHECK (hidden_reason IS NULL OR char_length(hidden_reason) <= 500);
CREATE INDEX portfolio_projects_hidden_by_idx ON public.portfolio_projects USING btree (hidden_by);
CREATE INDEX media_hidden_by_idx ON public.media USING btree (hidden_by);

-- ── Only an admin changes the moderation state (same rule as a job) ──────
CREATE FUNCTION internal.portfolio_moderation_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if (select auth.uid()) is null or internal.caller_is_admin() then
    return new;
  end if;
  if (tg_op = 'INSERT' and (new.hidden_at is not null or new.hidden_by is not null or new.hidden_reason is not null))
     or (tg_op = 'UPDATE' and (new.hidden_at is distinct from old.hidden_at or new.hidden_by is distinct from old.hidden_by or new.hidden_reason is distinct from old.hidden_reason)) then
    raise exception 'Only a moderator can hide or restore a portfolio piece' using errcode = '42501';
  end if;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.portfolio_moderation_guard() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION internal.portfolio_moderation_guard() TO service_role;
CREATE TRIGGER portfolio_moderation_guard BEFORE INSERT OR UPDATE ON public.portfolio_projects FOR EACH ROW EXECUTE FUNCTION internal.portfolio_moderation_guard();

CREATE FUNCTION internal.media_moderation_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if (select auth.uid()) is null or internal.caller_is_admin() then
    return new;
  end if;
  if (tg_op = 'INSERT' and (new.hidden_at is not null or new.hidden_by is not null or new.hidden_reason is not null))
     or (tg_op = 'UPDATE' and (new.hidden_at is distinct from old.hidden_at or new.hidden_by is distinct from old.hidden_by or new.hidden_reason is distinct from old.hidden_reason)) then
    raise exception 'Only a moderator can hide or restore a media item' using errcode = '42501';
  end if;
  if new.hidden_at is not null and new.shared then
    raise exception 'A media item a moderator hid cannot be shared' using errcode = '42501';
  end if;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.media_moderation_guard() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION internal.media_moderation_guard() TO service_role;
CREATE TRIGGER media_moderation_guard BEFORE INSERT OR UPDATE ON public.media FOR EACH ROW EXECUTE FUNCTION internal.media_moderation_guard();

-- ── Who reads a hidden thing ─────────────────────────────────────────────
-- A piece: public readers lose it; its owner keeps it (and reads the reason).
DROP POLICY "portfolio_projects view" ON public.portfolio_projects;
CREATE POLICY "portfolio_projects view" ON public.portfolio_projects FOR SELECT TO anon, authenticated
  USING ((visibility = 'public' AND hidden_at IS NULL) OR user_id = (SELECT auth.uid()));

-- A media item: the project's people lose it; the person who added it and the project's owner keep it.
DROP POLICY "media view" ON public.media;
CREATE POLICY "media view" ON public.media FOR SELECT TO authenticated
  USING (
    internal.can_access_project(project_id)
    AND (hidden_at IS NULL OR created_by = (SELECT auth.uid()) OR internal.is_project_creator(project_id))
  );

-- The file itself: a hidden item's file is not readable by the rest of the project either.
CREATE FUNCTION internal.media_object_hidden_from_me(object_name text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.media m
    where m.storage_path = object_name and m.hidden_at is not null
      and m.created_by is distinct from (select auth.uid())
      and not internal.is_project_creator(m.project_id)
  );
$function$;
REVOKE ALL ON FUNCTION internal.media_object_hidden_from_me(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION internal.media_object_hidden_from_me(text) TO authenticated, service_role;
DROP POLICY "project-media: members read" ON storage.objects;
CREATE POLICY "project-media: members read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'project-media' AND internal.can_access_project(internal.path_project_id(name)) AND NOT internal.media_object_hidden_from_me(name));

-- ── The definer readers that bypass the policies ─────────────────────────
-- Each is its latest body with a hidden_at test added (nothing else changed).
CREATE OR REPLACE FUNCTION internal.is_shared_media_object(object_name text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.media m join public.projects p on p.id = m.project_id
    where m.storage_path = object_name and m.shared and m.hidden_at is null and p.visibility in ('link', 'public')
  ) or exists (
    select 1 from public.media m
    join public.mood_board_items i on i.media_id = m.id and i.project_id = m.project_id
    join public.mood_board_shares sh on sh.board_id = i.board_id
    where m.storage_path = object_name and m.hidden_at is null
      and (sh.expires_at is null or sh.expires_at > now())
  );
$function$;

CREATE OR REPLACE FUNCTION public.get_public_showcase(p_limit integer DEFAULT 24)
 RETURNS TABLE(media_id uuid, kind text, title text, storage_path text, external_url text, project_title text, share_token text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select m.id, m.kind, m.title, m.storage_path, m.external_url, p.title, p.share_token
  from public.media m join public.projects p on p.id = m.project_id
  where m.shared and m.hidden_at is null and p.visibility = 'public' and not p.is_sample and m.kind in ('image', 'video')
  order by m.created_at desc
  limit least(greatest(coalesce(p_limit, 24), 1), 100);
$function$;

CREATE OR REPLACE FUNCTION public.get_published_media(p_media_id uuid)
 RETURNS TABLE(storage_path text, kind text, mime_type text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select m.storage_path, m.kind, m.mime_type
  from public.media m join public.projects p on p.id = m.project_id
  where m.id = p_media_id and m.shared and m.hidden_at is null and m.storage_path is not null
    and p.visibility in ('link', 'public');
$function$;

CREATE OR REPLACE FUNCTION public.get_shared_board(p_token text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with s as (
    select b.id, b.name, b.template, p.title as project_title
    from public.mood_board_shares sh
    join public.mood_boards b on b.id = sh.board_id
    join public.projects p on p.id = b.project_id
    where sh.token = p_token and coalesce(p_token, '') <> ''
      and (sh.expires_at is null or sh.expires_at > now())
  )
  select case when exists (select 1 from s) then jsonb_build_object(
    'name', (select name from s),
    'template', (select template from s),
    'project_title', (select project_title from s),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id, 'x', i.x, 'y', i.y, 'w', i.w, 'z', i.z, 'note', i.note,
        'media', case when m.id is null or m.hidden_at is not null then null else jsonb_build_object(
          'id', m.id, 'kind', m.kind, 'title', m.title, 'storage_path', m.storage_path,
          'external_url', m.external_url, 'mime_type', m.mime_type, 'width', m.width, 'height', m.height) end,
        'pins', coalesce((
          select jsonb_agg(jsonb_build_object('id', pn.id, 'x', pn.x, 'y', pn.y, 'text', pn.text) order by pn.created_at, pn.id)
          from public.mood_board_pins pn where pn.item_id = i.id
        ), '[]'::jsonb)
      ) order by i.z, i.created_at, i.id)
      from public.mood_board_items i
      left join public.media m on m.id = i.media_id
      where i.board_id = (select id from s)
    ), '[]'::jsonb)
  ) end;
$function$;

CREATE OR REPLACE FUNCTION public.get_shared_lookbook(p_token text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with p as (
    select id from public.projects
    where share_token = p_token and coalesce(p_token, '') <> '' and visibility in ('link', 'public')
  ),
  m as (
    select md.* from public.media md join p on p.id = md.project_id where md.shared and md.hidden_at is null
  ),
  sc as (
    select s.id, s.scene_number, coalesce(s.heading, s.title) as heading, s.script_id, s.ordinal,
           array_agg(sm.media_id order by sm.position, sm.created_at) as media_ids
    from public.scenes s
    join public.scene_media sm on sm.scene_id = s.id
    join m on m.id = sm.media_id
    where s.removed_at is null
    group by s.id
  )
  select case when exists (select 1 from p) then jsonb_build_object(
    'media', coalesce((select jsonb_agg(jsonb_build_object(
        'id', m.id, 'kind', m.kind, 'title', m.title, 'board', m.board,
        'storage_path', m.storage_path, 'external_url', m.external_url,
        'mime_type', m.mime_type, 'width', m.width, 'height', m.height
      ) order by m.created_at, m.id) from m), '[]'::jsonb),
    'scenes', coalesce((select jsonb_agg(jsonb_build_object(
        'id', sc.id, 'scene_number', sc.scene_number, 'heading', sc.heading, 'media_ids', to_jsonb(sc.media_ids)
      ) order by sc.script_id, sc.ordinal) from sc), '[]'::jsonb)
  ) end;
$function$;

-- Portfolio pieces: the share link, the public page, the directory, the credits link and the recent-work strip.
CREATE OR REPLACE FUNCTION public.get_shared_portfolio(p_token text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT to_jsonb(p)
         || jsonb_build_object(
              'portfolio_media', coalesce((SELECT jsonb_agg(to_jsonb(m) ORDER BY m.created_at, m.id) FROM public.portfolio_media m WHERE m.project_id = p.id), '[]'::jsonb),
              'portfolio_blocks', coalesce((SELECT jsonb_agg(to_jsonb(b) ORDER BY b.position, b.id) FROM public.portfolio_blocks b WHERE b.portfolio_project_id = p.id), '[]'::jsonb),
              'profiles', (SELECT jsonb_build_object('username', pr.username, 'role', pr.role, 'avatar_url', pr.avatar_url) FROM public.profiles pr WHERE pr.id = p.user_id))
    FROM public.portfolio_projects p
   WHERE coalesce(p_token, '') <> ''
     AND p.share_token = p_token
     AND p.hidden_at IS NULL
     AND p.visibility IN ('public', 'unlisted');
$function$;

CREATE OR REPLACE FUNCTION public.get_recent_work(p_limit integer DEFAULT 3)
 RETURNS TABLE(title text, year integer, category text, role text, accent_color text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select w.title, w.year, w.category, w.role, w.accent_color
    from public.portfolio_projects w
   where w.visibility = 'public' and w.hidden_at is null
     and not exists (select 1 from public.profiles u where u.id = w.user_id and u.is_sample)
     and not exists (select 1 from public.projects p where p.id = w.source_project_id and p.is_sample)
   order by w.created_at desc
   limit least(greatest(coalesce(p_limit, 3), 1), 24);
$function$;

CREATE OR REPLACE FUNCTION public.list_public_portfolios(p_query text DEFAULT NULL::text, p_limit integer DEFAULT 24, p_offset integer DEFAULT 0)
 RETURNS TABLE(username text, role text, location text, bio text, avatar_url text, status text, pieces integer, cover_url text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT pr.username, pr.role, pr.location, left(pr.bio, 240), pr.avatar_url, pr.status,
         (SELECT count(*)::integer FROM public.portfolio_projects p WHERE p.user_id = pr.id AND p.visibility = 'public' AND p.hidden_at IS NULL),
         (SELECT p.cover_url FROM public.portfolio_projects p
           WHERE p.user_id = pr.id AND p.visibility = 'public' AND p.hidden_at IS NULL AND p.cover_url IS NOT NULL
           ORDER BY p.year DESC NULLS LAST, p.created_at DESC LIMIT 1)
    FROM public.profiles pr
   WHERE pr.portfolio_page = 'public'
     AND NOT pr.is_sample
     AND (coalesce(btrim(p_query), '') = ''
          OR pr.username ILIKE '%' || replace(replace(replace(btrim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%'
          OR coalesce(pr.role, '') ILIKE '%' || replace(replace(replace(btrim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%'
          OR coalesce(pr.location, '') ILIKE '%' || replace(replace(replace(btrim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%')
   ORDER BY 7 DESC, pr.username
   LIMIT least(greatest(coalesce(p_limit, 24), 1), 49)
   OFFSET greatest(coalesce(p_offset, 0), 0);
$function$;

CREATE OR REPLACE FUNCTION public.get_person_credits(p_user uuid)
 RETURNS TABLE(project_id uuid, title text, project_type text, year integer, accent_color text, kind text, credit text, character_name text, department text, portfolio_project_id uuid)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with credits as (
    select p.id as pid, 'creator'::text as kind, coalesce(nullif(pr.role, ''), 'Filmmaker') as credit, null::text as character_name, 0 as ord
      from public.projects p join public.profiles pr on pr.id = p.creator_id
     where p.creator_id = p_user
    union all
    select c.project_id, 'crew', coalesce(c.craft, initcap(c.role)), null, 1
      from public.project_crew c
     where c.user_id = p_user and coalesce(c.status, 'confirmed') = 'confirmed'
    union all
    select x.project_id, 'crew', x.craft, null, 1
      from public.project_crew_crafts x join public.project_crew c on c.project_id = x.project_id and c.user_id = x.user_id
     where x.user_id = p_user and coalesce(c.status, 'confirmed') = 'confirmed' and x.craft is distinct from c.craft
    union all
    select k.project_id, 'cast', 'Cast', k.character_name, 2
      from public.character_castings k
     where k.crew_user_id = p_user
    union all
    select r.project_id, 'crew', r.craft, null, 1
      from public.credit_requests r
     where r.requester_id = p_user and r.status = 'approved'
  )
  select p.id, p.title, p.project_type, extract(year from p.created_at)::integer, p.accent_color,
         cr.kind, cr.credit, cr.character_name, cf.department,
         (select pp.id from public.portfolio_projects pp
           where pp.user_id = p_user and pp.source_project_id = p.id
             and ((pp.visibility = 'public' and pp.hidden_at is null) or pp.user_id = (select auth.uid()))
           limit 1)
    from credits cr
    join public.projects p on p.id = cr.pid
    left join public.crafts cf on cf.name = cr.credit
   where p.visibility = 'public' or internal.can_access_project(p.id)
   order by p.created_at desc, cr.ord, cr.credit, cr.character_name;
$function$;

CREATE OR REPLACE FUNCTION public.get_portfolio_page(p_handle text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object(
           'profile', jsonb_build_object('username', pr.username, 'role', pr.role, 'location', pr.location, 'bio', pr.bio,
                                         'avatar_url', pr.avatar_url, 'status', pr.status),
           'page', pr.portfolio_page,
           'pieces', coalesce((
             SELECT jsonb_agg(jsonb_build_object('title', p.title, 'year', p.year, 'role', p.role, 'category', p.category,
                                                 'description', p.description, 'cover_url', p.cover_url,
                                                 'accent_color', p.accent_color, 'share_token', p.share_token, 'pinned', p.pinned,
                                                 'laurels', coalesce((SELECT jsonb_agg(jsonb_build_object('name', l.name, 'kind', l.kind, 'year', l.year)
                                                                                         ORDER BY l.year DESC NULLS LAST, l.created_at)
                                                                        FROM public.portfolio_laurels l WHERE l.portfolio_project_id = p.id), '[]'::jsonb))
                              ORDER BY p.pinned DESC, p.position NULLS LAST, p.year DESC NULLS LAST, p.created_at DESC)
               FROM public.portfolio_projects p
              WHERE p.user_id = pr.id AND p.visibility = 'public' AND p.hidden_at IS NULL), '[]'::jsonb),
           'credits', coalesce((
             SELECT jsonb_agg(jsonb_build_object('title', c.title, 'year', c.year, 'project_type', c.project_type,
                                                 'accent_color', c.accent_color, 'share_token', c.share_token,
                                                 'kind', c.kind, 'credit', c.credit, 'character_name', c.character_name)
                              ORDER BY c.created_at DESC, c.ord, c.credit, c.character_name)
               FROM (
                 SELECT pj.title, extract(year FROM pj.created_at)::integer AS year, pj.project_type, pj.accent_color,
                        pj.share_token, pj.created_at, cr.kind, cr.credit, cr.character_name, cr.ord
                   FROM (
                     SELECT j.id AS pid, 'creator'::text AS kind, coalesce(nullif(pr.role, ''), 'Filmmaker') AS credit, NULL::text AS character_name, 0 AS ord
                       FROM public.projects j WHERE j.creator_id = pr.id
                     UNION ALL
                     SELECT k.project_id, 'crew', coalesce(k.craft, initcap(k.role)), NULL, 1
                       FROM public.project_crew k
                      WHERE k.user_id = pr.id AND coalesce(k.status, 'confirmed') = 'confirmed'
                     UNION ALL
                     SELECT x.project_id, 'crew', x.craft, NULL, 1
                       FROM public.project_crew_crafts x JOIN public.project_crew k ON k.project_id = x.project_id AND k.user_id = x.user_id
                      WHERE x.user_id = pr.id AND coalesce(k.status, 'confirmed') = 'confirmed' AND x.craft IS DISTINCT FROM k.craft
                     UNION ALL
                     SELECT g.project_id, 'cast', 'Cast', g.character_name, 2
                       FROM public.character_castings g WHERE g.crew_user_id = pr.id
                     UNION ALL
                     SELECT r.project_id, 'crew', r.craft, NULL, 1
                       FROM public.credit_requests r WHERE r.requester_id = pr.id AND r.status = 'approved'
                   ) cr
                   JOIN public.projects pj ON pj.id = cr.pid
                  WHERE pj.visibility = 'public' AND pj.share_token IS NOT NULL
               ) c), '[]'::jsonb),
           'verified_laurels', coalesce((
             SELECT jsonb_agg(jsonb_build_object('film', v.title, 'share_token', v.share_token, 'name', v.name)
                              ORDER BY v.created_at DESC, v.name)
               FROM (
                 SELECT DISTINCT pj.title, pj.share_token, pj.created_at, f ->> 'name' AS name
                   FROM public.projects pj
                   CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(pj.festival_submissions) = 'array' THEN pj.festival_submissions ELSE '[]'::jsonb END) f
                  WHERE pj.visibility = 'public' AND pj.share_token IS NOT NULL
                    AND (pj.creator_id = pr.id
                         OR EXISTS (SELECT 1 FROM public.project_crew k WHERE k.project_id = pj.id AND k.user_id = pr.id AND coalesce(k.status, 'confirmed') = 'confirmed')
                         OR EXISTS (SELECT 1 FROM public.character_castings g WHERE g.project_id = pj.id AND g.crew_user_id = pr.id)
                         OR EXISTS (SELECT 1 FROM public.credit_requests r WHERE r.project_id = pj.id AND r.requester_id = pr.id AND r.status = 'approved'))
                    AND f ->> 'status' = 'accepted' AND coalesce(btrim(f ->> 'name'), '') <> ''
               ) v), '[]'::jsonb))
    FROM public.profiles pr
   WHERE coalesce(btrim(p_handle), '') <> ''
     AND lower(pr.username) = lower(btrim(p_handle))
     AND pr.portfolio_page IN ('unlisted', 'public')
   ORDER BY (pr.username = btrim(p_handle)) DESC
   LIMIT 1;
$function$;

-- ── Hide or restore: now for pieces and media items too ──────────────────
-- Same signature and checks as 20261121000600, two more kinds. Hiding a media item also takes it off the share link.
CREATE OR REPLACE FUNCTION public.admin_hide_content(p_kind text, p_target uuid, p_hidden boolean, p_reason text DEFAULT NULL)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := (select auth.uid());
  why text := left(nullif(btrim(coalesce(p_reason, '')), ''), 500);
begin
  if not internal.caller_is_admin() then
    raise exception 'Only an admin can do this' using errcode = '42501';
  end if;
  if p_kind = 'message' then
    perform public.admin_hide_message(p_target, p_hidden);
    return;
  elsif p_kind = 'job' then
    update public.jobs set
      hidden_at = case when p_hidden then coalesce(hidden_at, now()) else null end,
      hidden_by = case when p_hidden then coalesce(hidden_by, me) else null end,
      hidden_reason = case when p_hidden then coalesce(why, hidden_reason) else null end
    where id = p_target;
  elsif p_kind = 'profile' then
    if p_hidden and exists (select 1 from public.profiles pr where pr.id = p_target and coalesce(pr.is_admin, false)) then
      raise exception 'An admin''s page cannot be taken down here' using errcode = '42501';
    end if;
    update public.profiles set
      hidden_at = case when p_hidden then coalesce(hidden_at, now()) else null end,
      portfolio_page = case when p_hidden then 'off' else portfolio_page end
    where id = p_target;
  elsif p_kind = 'portfolio' then
    update public.portfolio_projects set
      hidden_at = case when p_hidden then coalesce(hidden_at, now()) else null end,
      hidden_by = case when p_hidden then coalesce(hidden_by, me) else null end,
      hidden_reason = case when p_hidden then coalesce(why, hidden_reason) else null end
    where id = p_target;
  elsif p_kind = 'media' then
    update public.media set
      hidden_at = case when p_hidden then coalesce(hidden_at, now()) else null end,
      hidden_by = case when p_hidden then coalesce(hidden_by, me) else null end,
      hidden_reason = case when p_hidden then coalesce(why, hidden_reason) else null end,
      shared = case when p_hidden then false else shared end
    where id = p_target;
  else
    raise exception 'Unknown kind' using errcode = '22023';
  end if;
  if not found then
    raise exception 'No such %', p_kind using errcode = 'P0002';
  end if;
  insert into public.audit_logs (user_id, action, resource_type, resource_id, details)
    values (me, case when p_hidden then 'admin_hide_' else 'admin_unhide_' end || p_kind, p_kind, p_target, jsonb_build_object('reason', why));
end;
$function$;

-- The queue reads whether the reported thing is hidden (for these two kinds it was always false).
CREATE OR REPLACE FUNCTION public.admin_report_target(p_report uuid)
 RETURNS TABLE(author_id uuid, author_name text, hidden boolean, suspended boolean, suspended_reason text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r public.reports;
  who uuid;
  is_hidden boolean;
begin
  if not internal.caller_is_admin() then
    raise exception 'Only an admin can do this' using errcode = '42501';
  end if;
  select * into r from public.reports where id = p_report;
  if not found then
    raise exception 'No such report' using errcode = 'P0002';
  end if;
  if r.kind = 'message' then
    select m.sender_id, m.hidden_at is not null into who, is_hidden from public.messages m where m.id = r.target_id;
  elsif r.kind = 'job' then
    select j.created_by, j.hidden_at is not null into who, is_hidden from public.jobs j where j.id = r.target_id;
  elsif r.kind = 'portfolio' then
    select w.user_id, w.hidden_at is not null into who, is_hidden from public.portfolio_projects w where w.id = r.target_id;
  elsif r.kind = 'media' then
    select i.created_by, i.hidden_at is not null into who, is_hidden from public.media i where i.id = r.target_id;
  else
    select p.id, p.hidden_at is not null into who, is_hidden from public.profiles p where p.id = r.target_id;
  end if;
  return query
    select a.id, a.username, coalesce(is_hidden, false), a.suspended_at is not null, a.suspended_reason
    from public.profiles a where a.id = who;
end;
$function$;

-- A hidden piece gives no share link (the link no longer opens it).
CREATE OR REPLACE FUNCTION public.admin_reported_item(p_report uuid)
 RETURNS TABLE(title text, detail text, share_token text, external_url text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not internal.caller_is_admin() then
    raise exception 'Only an admin can do this' using errcode = '42501';
  end if;
  return query
    select w.title, w.visibility,
           case when w.visibility in ('public', 'unlisted') and w.hidden_at is null then w.share_token end,
           null::text
    from public.reports r
    join public.portfolio_projects w on w.id = r.target_id
    where r.id = p_report and r.kind = 'portfolio'
    union all
    select i.title, i.kind, null::text, i.external_url
    from public.reports r
    join public.media i on i.id = r.target_id
    where r.id = p_report and r.kind = 'media';
  if not found then
    raise exception 'No such reported item' using errcode = 'P0002';
  end if;
end;
$function$;
