-- The held-push worker asks the app to release a person's held pushes only once their quiet hours are over (BACKLOG 3.55, RULES 9).
--
-- internal.push_release_held() (20261123000100) runs every 5 minutes and posted {release_for} for EVERY person with a push held for quiet
-- hours, so someone with an eight-hour quiet night cost about 96 calls to the app, each answered "still quiet". The worker now reads the
-- person's quiet hours itself (profiles.notification_prefs.quiet, the same {on, start, end, tz} the app reads in lib/notifications/quiet.ts)
-- and skips anyone still inside them: about one call per person per night instead.
-- The check is only a pre-filter: the app still decides (releaseHeld re-reads the prefs), and anything this function cannot read the way the
-- app does (a window that is off or not HH:MM, start = end, a zone that is not an IANA name or UTC, an error) counts as "not quiet", so the
-- worker asks as it did before rather than hold a push the app would send. No new column: a stored release time would go stale whenever the
-- person changes their quiet hours.
-- Test: tests/integration/push.test.ts ("the held-push worker").

CREATE OR REPLACE FUNCTION internal.in_quiet_hours(p_prefs jsonb, p_at timestamptz)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
  q jsonb := p_prefs -> 'quiet';
  s text;
  e text;
  tz text;
  a integer;
  b integer;
  m integer;
  local_t time;
begin
  if q is null or jsonb_typeof(q) <> 'object' or (q -> 'on') is distinct from 'true'::jsonb then return false; end if;
  if jsonb_typeof(q -> 'start') <> 'string' or jsonb_typeof(q -> 'end') <> 'string' or jsonb_typeof(q -> 'tz') <> 'string' then return false; end if;
  s := q ->> 'start';
  e := q ->> 'end';
  tz := q ->> 'tz';
  if s !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or e !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then return false; end if;
  -- An IANA name (Area/Location, as Settings stores it) or UTC; a POSIX string like 'UTC+5' Postgres would read differently from the app.
  if tz !~ '^[A-Za-z_]+(/[A-Za-z0-9_+-]+)+$' and tz <> 'UTC' then return false; end if;
  a := split_part(s, ':', 1)::integer * 60 + split_part(s, ':', 2)::integer;
  b := split_part(e, ':', 1)::integer * 60 + split_part(e, ':', 2)::integer;
  if a = b then return false; end if;
  local_t := (p_at at time zone tz)::time;
  m := extract(hour from local_t)::integer * 60 + extract(minute from local_t)::integer;
  return case when a < b then m >= a and m < b else m >= a or m < b end;
exception when others then
  return false;
end;
$function$;
REVOKE ALL ON FUNCTION internal.in_quiet_hours(jsonb, timestamptz) FROM PUBLIC, anon, authenticated;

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
  select * into cfg from internal.push_config limit 1;
  if cfg.dispatch_url is null then return; end if;
  for uid in
    select h.user_id
    from (
      select distinct n.user_id
      from public.notifications n
      where n.push_skipped = 'quiet-hours'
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
