-- Moderation: anyone signed in can also report a portfolio piece and a media item.
--
-- Same table, same policies (20261013010000: report as yourself, one per person per
-- thing, read your own or all as an admin, only an admin settles). This widens the
-- kinds, teaches the admin functions who wrote the new things (so "suspend the
-- author" works), words the reporter's notification, and gives the admin one read of
-- a reported piece or item, which RLS otherwise keeps from someone outside it.
-- Hiding a reported piece or item is not built: admin_hide_content still refuses
-- these two kinds, and the queue offers no Hide button for them.

ALTER TABLE public.reports DROP CONSTRAINT reports_kind_check;
ALTER TABLE public.reports
  ADD CONSTRAINT reports_kind_check CHECK (kind IN ('message', 'job', 'profile', 'portfolio', 'media'));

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
REVOKE ALL ON FUNCTION internal.reports_notify_outcome() FROM PUBLIC, anon, authenticated;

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
    select w.user_id, false into who, is_hidden from public.portfolio_projects w where w.id = r.target_id;
  elsif r.kind = 'media' then
    select i.created_by, false into who, is_hidden from public.media i where i.id = r.target_id;
  else
    select p.id, p.hidden_at is not null into who, is_hidden from public.profiles p where p.id = r.target_id;
  end if;
  return query
    select a.id, a.username, coalesce(is_hidden, false), a.suspended_at is not null, a.suspended_reason
    from public.profiles a where a.id = who;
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

-- What an admin reads of a reported portfolio piece or media item, and only a reported
-- one: its title, and the link to it when there is one a link can open. A piece gives
-- its share token only while it is public or link-only (a private piece stays private);
-- a media item gives its external link only (no access to the project or its files).
CREATE FUNCTION public.admin_reported_item(p_report uuid)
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
           case when w.visibility in ('public', 'unlisted') then w.share_token end,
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
REVOKE ALL ON FUNCTION public.admin_reported_item(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_reported_item(uuid) TO authenticated, service_role;
