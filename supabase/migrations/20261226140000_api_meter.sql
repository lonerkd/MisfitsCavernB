-- Per-principal API meter (BACKLOG 3.88; build pack slice 2b): calls, bytes out and writes per minute, summed over 24
-- hours on each take. Keyed by who is asking (a person, or later an agent), never by IP, and by project. Written only
-- by api_take; rows older than two days are purged hourly. internal.api_limits holds the ceilings and the circuit
-- breaker (paused), flipped by the owner with one UPDATE in the dashboard.
CREATE TABLE internal.api_meter (
  principal text NOT NULL CHECK (principal ~ '^(u|a):[0-9a-f-]{36}$'),
  project_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000',
  minute timestamptz NOT NULL,
  calls integer NOT NULL DEFAULT 0 CHECK (calls >= 0),
  bytes bigint NOT NULL DEFAULT 0 CHECK (bytes >= 0),
  writes integer NOT NULL DEFAULT 0 CHECK (writes >= 0),
  PRIMARY KEY (principal, project_id, minute)
);
CREATE INDEX api_meter_principal_minute_idx ON internal.api_meter (principal, minute);
CREATE INDEX api_meter_project_minute_idx ON internal.api_meter (project_id, minute);
CREATE INDEX api_meter_minute_idx ON internal.api_meter (minute);
CREATE TABLE internal.api_limits (
  kind text PRIMARY KEY CHECK (kind IN ('agent', 'person', 'project', 'global')),
  calls_per_minute integer NOT NULL, calls_per_day integer NOT NULL,
  bytes_per_day bigint NOT NULL, writes_per_minute integer NOT NULL, writes_per_day integer NOT NULL,
  paused boolean NOT NULL DEFAULT false
);
INSERT INTO internal.api_limits VALUES
  ('agent',     60,   3000,   26214400,  10,   200, false),
  ('person',   120,  10000,  104857600,  30,  2000, false),
  ('project',  600,  10000,  104857600,  60,  2000, false),
  ('global',  3000, 200000, 1073741824, 300, 20000, false);
REVOKE ALL ON internal.api_meter, internal.api_limits FROM PUBLIC, anon, authenticated;

-- Take from the meter for the caller (from auth.uid() and the agent claim: nobody can name someone else).
-- p_calls and p_writes are checked against the limits; a bytes-only record (p_calls = 0, p_writes = 0) is always kept.
-- Returns {allowed, reason, retry_after}: reason in minute, day, project, global, paused, unauthenticated.
CREATE FUNCTION public.api_take(p_project uuid, p_calls integer, p_bytes bigint, p_writes integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
declare
  uid uuid := (select auth.uid());
  ag uuid := internal.current_agent();
  who text;
  pk uuid := coalesce(p_project, '00000000-0000-0000-0000-000000000000'::uuid);
  m timestamptz := date_trunc('minute', now());
  since timestamptz := now() - interval '24 hours';
  lim internal.api_limits;
  glob internal.api_limits;
  proj internal.api_limits;
  s record;
begin
  if uid is null then
    return jsonb_build_object('allowed', false, 'reason', 'unauthenticated', 'retry_after', null);
  end if;
  if p_calls is null or p_bytes is null or p_writes is null
     or p_calls not between 0 and 10 or p_writes not between 0 and 100 or p_bytes not between 0 and 536870912 then
    raise exception 'api_take_invalid' using errcode = '22023';
  end if;
  who := case when ag is null then 'u:' || uid::text else 'a:' || ag::text end;
  select * into lim from internal.api_limits where kind = case when ag is null then 'person' else 'agent' end;
  select * into glob from internal.api_limits where kind = 'global';
  if lim.paused or glob.paused then
    return jsonb_build_object('allowed', false, 'reason', 'paused', 'retry_after', null);
  end if;
  perform pg_advisory_xact_lock(hashtextextended(who, 0));
  if p_calls > 0 or p_writes > 0 then
    select coalesce(sum(calls) filter (where minute = m), 0) as cm, coalesce(sum(writes) filter (where minute = m), 0) as wm,
           coalesce(sum(calls), 0) as cd, coalesce(sum(writes), 0) as wd, coalesce(sum(bytes), 0) as bd,
           min(minute) as oldest
      into s from internal.api_meter where principal = who and minute > since;
    if s.cm + p_calls > lim.calls_per_minute or s.wm + p_writes > lim.writes_per_minute then
      return jsonb_build_object('allowed', false, 'reason', 'minute',
        'retry_after', greatest(1, ceil(extract(epoch from (m + interval '1 minute' - now())))::int));
    end if;
    if s.cd + p_calls > lim.calls_per_day or s.wd + p_writes > lim.writes_per_day or s.bd >= lim.bytes_per_day then
      return jsonb_build_object('allowed', false, 'reason', 'day',
        'retry_after', greatest(60, ceil(extract(epoch from (coalesce(s.oldest, m) + interval '24 hours' - now())))::int));
    end if;
    if ag is not null then                   -- reached only once agents exist (thread-1 S9 and S10)
      select * into proj from internal.api_limits where kind = 'project';
      select coalesce(sum(calls) filter (where minute = m), 0) as cm, coalesce(sum(writes) filter (where minute = m), 0) as wm,
             coalesce(sum(calls), 0) as cd, coalesce(sum(writes), 0) as wd, coalesce(sum(bytes), 0) as bd
        into s from internal.api_meter where project_id = pk and principal like 'a:%' and minute > since;
      if proj.paused or s.cm + p_calls > proj.calls_per_minute or s.wm + p_writes > proj.writes_per_minute
         or s.cd + p_calls > proj.calls_per_day or s.wd + p_writes > proj.writes_per_day or s.bd >= proj.bytes_per_day then
        return jsonb_build_object('allowed', false, 'reason', 'project', 'retry_after', 60);
      end if;
      select coalesce(sum(calls) filter (where minute = m), 0) as cm, coalesce(sum(writes) filter (where minute = m), 0) as wm,
             coalesce(sum(calls), 0) as cd, coalesce(sum(writes), 0) as wd, coalesce(sum(bytes), 0) as bd
        into s from internal.api_meter where principal like 'a:%' and minute > since;
      if s.cm + p_calls > glob.calls_per_minute or s.wm + p_writes > glob.writes_per_minute
         or s.cd + p_calls > glob.calls_per_day or s.wd + p_writes > glob.writes_per_day or s.bd >= glob.bytes_per_day then
        return jsonb_build_object('allowed', false, 'reason', 'global', 'retry_after', 60);
      end if;
    end if;
  end if;
  insert into internal.api_meter (principal, project_id, minute, calls, bytes, writes)
  values (who, pk, m, p_calls, p_bytes, p_writes)
  on conflict (principal, project_id, minute) do update
    set calls = internal.api_meter.calls + excluded.calls, bytes = internal.api_meter.bytes + excluded.bytes,
        writes = internal.api_meter.writes + excluded.writes;
  return jsonb_build_object('allowed', true, 'reason', null, 'retry_after', null);
end $$;
REVOKE ALL ON FUNCTION public.api_take(uuid, integer, bigint, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.api_take(uuid, integer, bigint, integer) TO authenticated;
SELECT cron.schedule('api-meter-purge', '41 * * * *',
  $$ delete from internal.api_meter where minute < now() - interval '2 days' $$);
