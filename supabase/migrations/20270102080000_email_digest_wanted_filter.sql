-- The daily email summary's worker only asks for a person who has something the summary would actually hold (BACKLOG 3.53).
-- Until now internal.email_digest_release asked for anyone with an unread notification from the last day that was not yet emailed, and
-- the app then dropped the kinds the person switched off and the projects they muted and answered "nothing new": up to twelve useless
-- asks in the person's hour. This mirrors that filter in SQL, so the worker leaves such a person alone.
--
-- Additive: one new invoker function and a re-created worker (same body, one more condition).
--   internal.notification_wanted(prefs, type, project)  the SQL twin of notificationWanted in lib/notifications/prefs.ts, compared
--       kind by kind in tests/integration/notification-email.test.ts: the older grouped switches (replies, jobs on unless stored false;
--       product off unless stored true), a per-kind switch stored as false, and a muted project (an always-on kind is never filtered).
--       Anything it cannot read counts as wanted, so the app, which re-reads everything, still decides.
-- No new job: the five-minute held-push worker calls the release.

CREATE OR REPLACE FUNCTION internal.notification_wanted(p_prefs jsonb, p_type text, p_project uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
  kinds jsonb := case when jsonb_typeof(p_prefs -> 'kinds') = 'object' then p_prefs -> 'kinds' else '{}'::jsonb end;
  muted jsonb := case when jsonb_typeof(p_prefs -> 'muted') = 'array' then p_prefs -> 'muted' else '[]'::jsonb end;
  always_on boolean := p_type in ('call_sheet', 'crew', 'support', 'report');
begin
  if p_type in ('reply', 'comment') then
    if (p_prefs -> 'replies') = 'false'::jsonb then return false; end if;
  elsif p_type in ('job', 'application') then
    if (p_prefs -> 'jobs') = 'false'::jsonb then return false; end if;
  elsif p_type = 'product' then
    if (p_prefs -> 'product') is distinct from 'true'::jsonb then return false; end if;
  elsif p_type in ('mention', 'task', 'note', 'review', 'signing', 'casting', 'permit', 'call_sheet_stale', 'cut_notes', 'budget', 'budget_changed', 'milestone_near', 'hub') then
    if (kinds -> p_type) = 'false'::jsonb then return false; end if;
  end if;
  if p_project is not null and not always_on then
    if exists (select 1 from jsonb_array_elements_text(muted) m where lower(m) = p_project::text) then return false; end if;
  end if;
  return true;
exception when others then
  return true;
end;
$function$;
REVOKE ALL ON FUNCTION internal.notification_wanted(jsonb, text, uuid) FROM PUBLIC, anon, authenticated;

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
          -- Only what the summary would hold: a kind they switched off or a project they muted is not something to ask for.
          and internal.notification_wanted(p.notification_prefs, n.type, n.project_id)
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
