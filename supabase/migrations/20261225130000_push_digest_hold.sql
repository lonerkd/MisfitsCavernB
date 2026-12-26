-- A daily digest for the phone (BACKLOG 3.53): a person who turns it on has normal notifications held in the bell (push_skipped = 'digest')
-- and sent as ONE push in the hour after their chosen time. The held-push worker already runs every five minutes; it now also asks the app
-- to release people with 'digest' rows, and the app decides whether it is their time (lib/push/dispatch.ts releaseHeld, lib/notifications/quiet.ts).
-- No new job and no new table: the marker's check gains one reason and the worker's selection gains it.

ALTER TABLE public.notifications DROP CONSTRAINT notifications_push_skipped_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_push_skipped_check
  CHECK (push_skipped IS NULL OR push_skipped IN ('switched-off', 'quiet-hours', 'digest', 'no-devices', 'failed', 'capped', 'gap'));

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
