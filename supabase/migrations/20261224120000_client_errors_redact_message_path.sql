-- Error reports (BACKLOG 3.14): a share link's token is the whole credential, and a crash on a share page stored it, in the
-- path, and in a stack or message that named the URL (the path rule kept it as the file name). The message was stored as
-- sent. All three are now redacted here too; lib/errors/redactStack.ts is the mirror. Rows already stored are not rewritten
-- (they age out after 30 days); Admin > Errors shows them redacted.
CREATE OR REPLACE FUNCTION public.report_client_error(p_kind text, p_message text, p_stack text, p_path text, p_digest text, p_release text, p_user_agent text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := (select auth.uid());
  msg text := left(btrim(coalesce(p_message, '')), 4000);
  pth text := coalesce(p_path, '');
  stk text := left(coalesce(p_stack, ''), 16000);
begin
  if msg = '' or p_kind is null or p_kind not in ('render', 'window', 'promise') then
    return; -- nothing worth keeping; never an error for the caller
  end if;
  -- At most 20 a minute from one person and 10 a minute from everyone signed
  -- out together. Whoever sends them, at most 2,000 a day and 10,000 kept in
  -- all: a flood past that is one bug repeating, not news, and without the caps
  -- a script with no sign-in could add about 800 MB a day and fill the
  -- database (security review, 2026-12-19).
  if (select count(*) from public.client_errors e
      where e.created_at > now() - interval '1 minute'
        and (e.user_id = uid or (uid is null and e.user_id is null))) >= (case when uid is null then 10 else 20 end)
     or (select count(*) from public.client_errors e where e.created_at > now() - interval '1 day') >= 2000
     or (select count(*) from public.client_errors) >= 10000 then
    return;
  end if;
  -- Redact the stack: an email, a JWT, an origin (scheme://host), a query
  -- string, a long hex run, a long base64-ish run, then every path cut down to
  -- its file name (the :line:col after it stays).
  stk := regexp_replace(stk, '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '[email]', 'g');
  stk := regexp_replace(stk, 'eyJ[A-Za-z0-9_-]{5,}(?:\.[A-Za-z0-9_-]+){1,2}', '[token]', 'g');
  stk := regexp_replace(stk, '[A-Za-z][A-Za-z0-9+.-]*:\/\/[^\/\s)]*', '[origin]', 'g');
  stk := regexp_replace(stk, '\?(?=[A-Za-z0-9_%.~+-]*=)[A-Za-z0-9_=&%.~+\/,;@-]*', '', 'g');
  stk := regexp_replace(stk, '\/(b|p|review|s|shared|sign|cast|api\/calendar)\/[A-Za-z0-9_-]{16,}', '/\1/[token]', 'g');
  stk := regexp_replace(stk, '[0-9A-Fa-f]{32,}', '[token]', 'g');
  stk := regexp_replace(stk, '(?=[A-Za-z0-9_-]*[0-9])[A-Za-z0-9_-]{40,}', '[token]', 'g');
  stk := regexp_replace(stk, '(?:[A-Za-z]:|\.{1,2})?[\\\/](?:[^\s()\\\/]+[\\\/])+([^\s()\\\/:]+)', '/\1', 'g');
  -- The message gets the same rules: it can carry the same things.
  msg := regexp_replace(msg, '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '[email]', 'g');
  msg := regexp_replace(msg, 'eyJ[A-Za-z0-9_-]{5,}(?:\.[A-Za-z0-9_-]+){1,2}', '[token]', 'g');
  msg := regexp_replace(msg, '[A-Za-z][A-Za-z0-9+.-]*:\/\/[^\/\s)]*', '[origin]', 'g');
  msg := regexp_replace(msg, '\?(?=[A-Za-z0-9_%.~+-]*=)[A-Za-z0-9_=&%.~+\/,;@-]*', '', 'g');
  msg := regexp_replace(msg, '\/(b|p|review|s|shared|sign|cast|api\/calendar)\/[A-Za-z0-9_-]{16,}', '/\1/[token]', 'g');
  msg := regexp_replace(msg, '[0-9A-Fa-f]{32,}', '[token]', 'g');
  msg := regexp_replace(msg, '(?=[A-Za-z0-9_-]*[0-9])[A-Za-z0-9_-]{40,}', '[token]', 'g');
  msg := regexp_replace(msg, '(?:[A-Za-z]:|\.{1,2})?[\\\/](?:[^\s()\\\/]+[\\\/])+([^\s()\\\/:]+)', '/\1', 'g');
  msg := left(msg, 1000);
  if btrim(msg) = '' then msg := '[redacted]'; end if; -- the column takes no empty message
  -- In a share route the token in the path is the whole credential.
  pth := regexp_replace(pth, '[?#].*$', '');
  pth := regexp_replace(pth, '^\/(b|p|review|s|shared|sign|cast|api\/calendar)\/[^\/]+', '/\1/[token]');
  insert into public.client_errors (user_id, kind, message, stack, path, digest, release, user_agent)
  values (uid, p_kind, msg,
          nullif(left(stk, 8000), ''), nullif(left(pth, 300), ''), nullif(left(p_digest, 100), ''),
          nullif(left(p_release, 60), ''), nullif(left(p_user_agent, 300), ''));
  -- Keep a month.
  delete from public.client_errors where created_at < now() - interval '30 days';
end;
$function$;

REVOKE ALL ON FUNCTION public.report_client_error(text, text, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.report_client_error(text, text, text, text, text, text, text) TO anon, authenticated;
