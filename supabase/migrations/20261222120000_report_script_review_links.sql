-- Moderation (BACKLOG 3.14): a shared script (/s/<token>) and a review link (/review/<token>) can be reported too.
--
-- Two more report kinds, 'script' (a script's id) and 'review' (a review link's id). As for boards and projects
-- (20261212120000), the page never hands a stranger the id: a signed-in visitor resolves it from the token. Unlike
-- those, the two resolvers answer nothing to somebody who is already on the project, who can raise it there.
-- An admin can suspend its writer (or the link's maker), or close the link: a script stops being shared and loses its
-- token, so sharing it again makes a new address; a review link is revoked and cannot be revived.

ALTER TABLE public.reports DROP CONSTRAINT reports_kind_check;
ALTER TABLE public.reports
  ADD CONSTRAINT reports_kind_check CHECK (kind IN ('message', 'job', 'profile', 'portfolio', 'media', 'board', 'project', 'script', 'review'));

CREATE FUNCTION public.get_shared_script_id(p_token text)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT s.id FROM public.scripts s
   WHERE auth.uid() IS NOT NULL AND s.shared AND coalesce(btrim(p_token), '') <> '' AND s.share_token = p_token
     AND s.created_by IS DISTINCT FROM auth.uid()
     AND (s.project_id IS NULL OR NOT coalesce(internal.can_access_project(s.project_id), false));
$function$;
REVOKE ALL ON FUNCTION public.get_shared_script_id(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_shared_script_id(text) TO authenticated;

CREATE FUNCTION public.get_review_link_id(p_token text)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT l.id FROM internal.live_review_link(p_token) l
   WHERE auth.uid() IS NOT NULL AND l.id IS NOT NULL
     AND NOT coalesce(internal.can_access_project(l.project_id), false);
$function$;
REVOKE ALL ON FUNCTION public.get_review_link_id(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_review_link_id(text) TO authenticated;

CREATE OR REPLACE FUNCTION internal.reports_notify_outcome()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  thing text;
begin
  if old.status <> 'open' or new.status not in ('resolved', 'dismissed') then return new; end if;
  thing := case new.kind
    when 'message' then 'a message'
    when 'job' then 'a job'
    when 'portfolio' then 'a portfolio piece'
    when 'media' then 'a media item'
    when 'board' then 'a shared mood board'
    when 'project' then 'a shared project'
    when 'script' then 'a shared script'
    when 'review' then 'a review link'
    else 'a profile'
  end;
  insert into public.notifications (user_id, type, title, body, link, created_by)
  values (
    new.reporter_id,
    'report',
    case new.status when 'resolved' then 'Your report was resolved' else 'Your report was dismissed' end,
    case new.status
      when 'resolved' then 'We looked at ' || thing || ' you reported and acted on it. Thank you for telling us.'
      else 'We looked at ' || thing || ' you reported and did not take action. Thank you for telling us.'
    end,
    null,
    null
  );
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION internal.shared_link_author(p_kind text, p_target uuid)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT CASE p_kind
    WHEN 'board' THEN coalesce(
      (SELECT sh.created_by FROM public.mood_board_shares sh WHERE sh.board_id = p_target),
      (SELECT b.created_by FROM public.mood_boards b WHERE b.id = p_target))
    WHEN 'project' THEN (SELECT p.creator_id FROM public.projects p WHERE p.id = p_target)
    WHEN 'script' THEN (SELECT coalesce(s.created_by, p.creator_id) FROM public.scripts s LEFT JOIN public.projects p ON p.id = s.project_id WHERE s.id = p_target)
    WHEN 'review' THEN (SELECT coalesce(l.created_by, p.creator_id) FROM public.review_links l JOIN public.projects p ON p.id = l.project_id WHERE l.id = p_target)
  END;
$function$;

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
  elsif p_kind in ('board', 'project', 'script', 'review') then
    if not p_hidden then
      raise exception 'A closed link is not reopened here: its owner can share it again' using errcode = '22023';
    end if;
    if p_kind = 'board' then
      delete from public.mood_board_shares where board_id = p_target;
      perform 1 from public.mood_boards where id = p_target;
    elsif p_kind = 'script' then
      update public.scripts set shared = false, share_token = null where id = p_target;
    elsif p_kind = 'review' then
      update public.review_links set revoked_at = coalesce(revoked_at, now()) where id = p_target;
    else
      update public.projects set visibility = 'team' where id = p_target and visibility in ('link', 'public');
      perform 1 from public.projects where id = p_target;
    end if;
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

CREATE OR REPLACE FUNCTION public.admin_moderate_report(p_report uuid, p_action text, p_reason text DEFAULT NULL)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := (select auth.uid());
  r public.reports;
  why text := left(nullif(btrim(coalesce(p_reason, '')), ''), 500);
  who uuid;
  done text;
begin
  if not internal.caller_is_admin() then
    raise exception 'Only an admin can do this' using errcode = '42501';
  end if;
  if p_action not in ('hide', 'suspend', 'dismiss') then
    raise exception 'Unknown action' using errcode = '22023';
  end if;
  if p_action <> 'dismiss' and why is null then
    raise exception 'Say why, in a line' using errcode = '22023';
  end if;
  select * into r from public.reports where id = p_report for update;
  if not found then
    raise exception 'No such report' using errcode = 'P0002';
  end if;

  if p_action = 'dismiss' then
    if r.status <> 'open' then
      raise exception 'This report is already settled' using errcode = '22023';
    end if;
    update public.reports set status = 'dismissed', resolved_by = me, resolved_at = now() where id = r.id;
  else
    if p_action = 'hide' then
      perform public.admin_hide_content(r.kind, r.target_id, true, why);
      done := 'hidden';
    else
      if r.kind = 'message' then select sender_id into who from public.messages where id = r.target_id;
      elsif r.kind = 'job' then select created_by into who from public.jobs where id = r.target_id;
      elsif r.kind = 'portfolio' then select user_id into who from public.portfolio_projects where id = r.target_id;
      elsif r.kind = 'media' then select created_by into who from public.media where id = r.target_id;
      elsif r.kind in ('board', 'project', 'script', 'review') then who := internal.shared_link_author(r.kind, r.target_id);
      else who := r.target_id;
      end if;
      if who is null then
        raise exception 'No such person' using errcode = 'P0002';
      end if;
      perform public.admin_set_suspended(who, true);
      update public.profiles set suspended_reason = why where id = who;
      done := 'suspended';
    end if;
    update public.reports set
      status = case when status = 'open' then 'resolved' else status end,
      resolved_by = coalesce(resolved_by, me),
      resolved_at = coalesce(resolved_at, now()),
      outcome = case when outcome is null or outcome = done then done else 'hidden_and_suspended' end
    where id = r.id;
  end if;

  insert into public.audit_logs (user_id, action, resource_type, resource_id, details)
    values (me, 'admin_moderate_report', 'report', r.id, jsonb_build_object('action', p_action, 'kind', r.kind, 'target', r.target_id, 'reason', why));
end;
$function$;

-- The queue reads whether the link is closed.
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
  elsif r.kind = 'board' then
    who := internal.shared_link_author('board', r.target_id);
    is_hidden := not exists (select 1 from public.mood_board_shares sh where sh.board_id = r.target_id);
  elsif r.kind = 'project' then
    who := internal.shared_link_author('project', r.target_id);
    select p.visibility not in ('link', 'public') into is_hidden from public.projects p where p.id = r.target_id;
  elsif r.kind = 'script' then
    who := internal.shared_link_author('script', r.target_id);
    select not s.shared into is_hidden from public.scripts s where s.id = r.target_id;
  elsif r.kind = 'review' then
    who := internal.shared_link_author('review', r.target_id);
    select l.revoked_at is not null or coalesce(l.expires_at <= now(), false) into is_hidden from public.review_links l where l.id = r.target_id;
  else
    select p.id, p.hidden_at is not null into who, is_hidden from public.profiles p where p.id = r.target_id;
  end if;
  return query
    select a.id, a.username, coalesce(is_hidden, false), a.suspended_at is not null, a.suspended_reason
    from public.profiles a where a.id = who;
end;
$function$;

-- What an admin reads of what was reported: its name, and its share token while the link is open.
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
    where r.id = p_report and r.kind = 'media'
    union all
    select b.name, p.title, sh.token, null::text
    from public.reports r
    join public.mood_boards b on b.id = r.target_id
    join public.projects p on p.id = b.project_id
    left join public.mood_board_shares sh on sh.board_id = b.id and (sh.expires_at is null or sh.expires_at > now())
    where r.id = p_report and r.kind = 'board'
    union all
    select p.title, p.visibility, case when p.visibility in ('link', 'public') then p.share_token end, null::text
    from public.reports r
    join public.projects p on p.id = r.target_id
    where r.id = p_report and r.kind = 'project'
    union all
    select s.title, coalesce(p.title, ''), case when s.shared then s.share_token end, null::text
    from public.reports r
    join public.scripts s on s.id = r.target_id
    left join public.projects p on p.id = s.project_id
    where r.id = p_report and r.kind = 'script'
    union all
    select coalesce(nullif(l.label, ''), 'Review link'), p.title,
           case when l.revoked_at is null and (l.expires_at is null or l.expires_at > now()) then l.token end, null::text
    from public.reports r
    join public.review_links l on l.id = r.target_id
    join public.projects p on p.id = l.project_id
    where r.id = p_report and r.kind = 'review';
  if not found then
    raise exception 'No such reported item' using errcode = 'P0002';
  end if;
end;
$function$;

-- Only the owner (or a shaper) changes sharing; closing a reported script's link is the one other case.
CREATE OR REPLACE FUNCTION internal.scripts_share_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  -- Signed-in callers only; the database's own jobs (account deletion, admin
  -- maintenance) have no caller and aren't sharing anything.
  if (select auth.uid()) is null then
    return new;
  end if;
  if tg_op = 'UPDATE'
     and new.shared is not distinct from old.shared
     and new.share_token is not distinct from old.share_token then
    return new;
  end if;
  -- A moderator closing a reported link: an admin may turn sharing off (and drop the token), never on, and never sets a new one.
  -- (Also when its owner switched it off a moment earlier and the token is still there.)
  if tg_op = 'UPDATE' and not coalesce(new.shared, false)
     and (new.share_token is null or new.share_token = old.share_token) and internal.caller_is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' and not coalesce(new.shared, false) then
    return new;
  end if;
  if not (
    (new.project_id is null and new.created_by = (select auth.uid()))
    or (new.project_id is not null and internal.can_shape_project(new.project_id))
  ) then
    raise exception 'Only the script''s owner can share it' using errcode = '42501';
  end if;
  if new.share_token is null or length(new.share_token) < 24 or new.share_token !~ '^[A-Za-z0-9_-]+$' then
    raise exception 'A share link needs a long random token' using errcode = '22023';
  end if;
  return new;
end;
$function$;

-- A revoked review link stays revoked (the app only ever makes a new one), so a moderator's close cannot be undone.
CREATE FUNCTION internal.review_links_stay_revoked()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if (select auth.uid()) is not null and old.revoked_at is not null and new.revoked_at is null then
    raise exception 'A closed review link is not reopened: send a new one' using errcode = '42501';
  end if;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.review_links_stay_revoked() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER review_links_stay_revoked BEFORE UPDATE OF revoked_at ON public.review_links
  FOR EACH ROW EXECUTE FUNCTION internal.review_links_stay_revoked();
