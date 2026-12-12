-- Moderation (BACKLOG 3.14): a shared mood board (/b/<token>) and a shared project page (/shared/<token>) can be reported.
--
-- Same table and policies as every other report (20261013010000). Two new kinds, 'board' (a mood board's id) and 'project'
-- (a project's id). The share pages never hand a stranger the id, so a signed-in visitor resolves it from the token:
-- get_shared_project_id already does that for a project (credit requests); get_shared_board_id does the same for a board.
--
-- What an admin can do about one: suspend whoever shared it (the board's link creator, else the board's creator; the
-- project's creator), or close the link. Closing a board's link deletes its share row; closing a project's link sets the
-- project back to 'team' (the crew still see it). Neither is "brought back" from the queue: the owner can share it again,
-- unless they are suspended (the suspension guard covers mood_board_shares and projects, 20261212000900).

ALTER TABLE public.reports DROP CONSTRAINT reports_kind_check;
ALTER TABLE public.reports
  ADD CONSTRAINT reports_kind_check CHECK (kind IN ('message', 'job', 'profile', 'portfolio', 'media', 'board', 'project'));

CREATE FUNCTION public.get_shared_board_id(p_token text)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT sh.board_id FROM public.mood_board_shares sh
   WHERE auth.uid() IS NOT NULL AND coalesce(btrim(p_token), '') <> '' AND sh.token = p_token
     AND (sh.expires_at IS NULL OR sh.expires_at > now());
$function$;
REVOKE ALL ON FUNCTION public.get_shared_board_id(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_shared_board_id(text) TO authenticated;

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

-- Who shared a reported board or project: the person an admin would suspend.
CREATE FUNCTION internal.shared_link_author(p_kind text, p_target uuid)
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
  END;
$function$;
REVOKE ALL ON FUNCTION internal.shared_link_author(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION internal.shared_link_author(text, uuid) TO service_role;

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
  elsif p_kind in ('board', 'project') then
    if not p_hidden then
      raise exception 'A closed link is not reopened here: its owner can share it again' using errcode = '22023';
    end if;
    if p_kind = 'board' then
      delete from public.mood_board_shares where board_id = p_target;
      perform 1 from public.mood_boards where id = p_target;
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
      elsif r.kind in ('board', 'project') then who := internal.shared_link_author(r.kind, r.target_id);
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

-- The queue reads whether the link is closed: a board with no share row, a project that is no longer 'link' or 'public'.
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
  else
    select p.id, p.hidden_at is not null into who, is_hidden from public.profiles p where p.id = r.target_id;
  end if;
  return query
    select a.id, a.username, coalesce(is_hidden, false), a.suspended_at is not null, a.suspended_reason
    from public.profiles a where a.id = who;
end;
$function$;

-- What an admin reads of a reported board or project: its name, and its share token while the link is open.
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
    where r.id = p_report and r.kind = 'project';
  if not found then
    raise exception 'No such reported item' using errcode = 'P0002';
  end if;
end;
$function$;
