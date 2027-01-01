-- A daily email summary for the people who do not use push (BACKLOG 3.53, the email slice; plans/2026-11-22-notification-system.md slice 6).
-- A person who turns on Settings › Notifications › "Email me a daily summary" gets ONE email a day, in the hour after their digest time
-- (notification_prefs.digest.at, default 08:00, in notification_prefs.quiet.tz), listing what they have not read yet. Off by default.
--
-- Additive only: one new column and two new functions; push_release_held is re-created with the same body plus one call.
--   notifications.emailed_at   when the notification went out in an email summary. Written only by the sender (service role), like
--                              pushed_at: the timing guard keeps a signed-in person's insert or update from setting it.
--   internal.email_digest_due  the SQL twin of lib/notifications/quiet.ts inEmailWindow (tests/integration/notification-email.test.ts
--                              compares them): the switch is on and `p_at` is in the hour after the digest time in the person's zone.
--   internal.email_digest_release  asks the app (the same dispatch URL and secret as push, body {email_for}) for each person who is due,
--                              has an unread notification from the last day not yet emailed, and was not emailed in the last 20 hours.
--                              The app re-reads everything, claims the rows (emailed_at stamped only where empty) and sends.
-- No new cron job: the five-minute held-push worker calls it.

ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS emailed_at timestamptz;

CREATE OR REPLACE FUNCTION internal.notifications_timing_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if tg_op = 'INSERT' then
    if (select auth.uid()) is not null then
      new.pushed_at := null;
      new.push_skipped := null;
      new.emailed_at := null;
    end if;
    -- A notification is written unread (the database's own writers may say otherwise, e.g. a seed).
    new.read_at := case when new.read then coalesce(new.read_at, now()) else null end;
    return new;
  end if;

  if (select auth.uid()) is not null then
    new.pushed_at := old.pushed_at;
    new.push_skipped := old.push_skipped;
    new.emailed_at := old.emailed_at;
  end if;
  if new.read and not old.read then
    new.read_at := now();
  elsif not new.read then
    new.read_at := null;
  else
    new.read_at := old.read_at;
  end if;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.notifications_timing_guard() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION internal.email_digest_due(p_prefs jsonb, p_at timestamptz)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
  at_s text := coalesce(p_prefs -> 'digest' ->> 'at', '08:00');
  tz text := coalesce(p_prefs -> 'quiet' ->> 'tz', 'UTC');
  a integer;
  m integer;
  local_t time;
begin
  if (p_prefs -> 'email_digest') is distinct from 'true'::jsonb then return false; end if;
  -- The app keeps 08:00 for a time that is not HH:MM, and counts in UTC for a zone it cannot read.
  if jsonb_typeof(p_prefs -> 'digest' -> 'at') is distinct from 'string' or at_s !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then at_s := '08:00'; end if;
  if jsonb_typeof(p_prefs -> 'quiet' -> 'tz') is distinct from 'string' or (tz !~ '^[A-Za-z_]+(/[A-Za-z0-9_+-]+)+$' and tz <> 'UTC') then tz := 'UTC'; end if;
  a := split_part(at_s, ':', 1)::integer * 60 + split_part(at_s, ':', 2)::integer;
  begin
    local_t := (p_at at time zone tz)::time;
  exception when others then
    local_t := (p_at at time zone 'UTC')::time;
  end;
  m := extract(hour from local_t)::integer * 60 + extract(minute from local_t)::integer;
  return ((m - a + 1440) % 1440) < 60;
exception when others then
  return false;
end;
$function$;
REVOKE ALL ON FUNCTION internal.email_digest_due(jsonb, timestamptz) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION internal.email_digest_release()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  cfg internal.push_config;
  uid uuid;
begin
  select * into cfg from internal.push_config limit 1;
  if cfg.dispatch_url is null then return; end if;
  for uid in
    select p.id
    from public.profiles p
    where (p.notification_prefs -> 'email_digest') = 'true'::jsonb
      and internal.email_digest_due(p.notification_prefs, now())
      and exists (
        select 1 from public.notifications n
        where n.user_id = p.id and not n.read and n.emailed_at is null and n.created_at > now() - interval '1 day'
      )
      -- At most one summary a day: a retried or overlapping run inside the same hour finds this and asks nothing.
      and not exists (
        select 1 from public.notifications n
        where n.user_id = p.id and n.emailed_at > now() - interval '20 hours'
      )
  loop
    perform net.http_post(
      url := cfg.dispatch_url,
      body := jsonb_build_object('email_for', uid),
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || cfg.secret),
      timeout_milliseconds := 5000
    );
  end loop;
exception when others then
  -- Email is a nicety: a failure here must never break the worker's schedule.
  return;
end;
$function$;
REVOKE ALL ON FUNCTION internal.email_digest_release() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION internal.push_release_held()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  cfg internal.push_config;
  uid uuid;
begin
  -- The daily email summary rides on this worker's schedule (its own function, which never raises).
  perform internal.email_digest_release();
  select * into cfg from internal.push_config limit 1;
  if cfg.dispatch_url is null then return; end if;
  for uid in
    select h.user_id
    from (
      select distinct n.user_id
      from public.notifications n
      where n.push_skipped in ('quiet-hours', 'digest')
        and n.pushed_at is null
        and n.created_at > now() - interval '1 day'
        and exists (select 1 from public.push_subscriptions s where s.user_id = n.user_id)
    ) h
    left join public.profiles p on p.id = h.user_id
    -- Still inside their quiet hours: nothing to release yet, so do not ask (the next run after they end does).
    where not internal.in_quiet_hours(p.notification_prefs, now())
  loop
    perform net.http_post(
      url := cfg.dispatch_url,
      body := jsonb_build_object('release_for', uid),
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || cfg.secret),
      timeout_milliseconds := 5000
    );
  end loop;
exception when others then
  -- Push is a nicety: a failure here must never break the worker's schedule.
  return;
end;
$function$;
REVOKE ALL ON FUNCTION internal.push_release_held() FROM PUBLIC, anon, authenticated;
