-- The API meter's bytes-only takes are bounded (BACKLOG 3.88 slice 2b, review of 20261226140000): a take with no calls
-- and no writes is never refused, so before this a signed-in person could add a counter row per call by naming a new
-- project each time. Now a zero take records nothing, and a bytes-only take joins a row the caller already made for that
-- project this minute or the last, or else their no-project row. Grants are kept by CREATE OR REPLACE.
CREATE OR REPLACE FUNCTION public.api_take(p_project uuid, p_calls integer, p_bytes bigint, p_writes integer)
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
  if p_calls = 0 and p_writes = 0 then
    if p_bytes = 0 then
      return jsonb_build_object('allowed', true, 'reason', null, 'retry_after', null);
    end if;
    -- A bytes-only record is never refused, so it may not open rows of its own: it joins this caller's row for the
    -- project if they made a counted call there this minute or the last, and their no-project row otherwise.
    if not exists (select 1 from internal.api_meter
                    where principal = who and project_id = pk and minute >= m - interval '1 minute') then
      pk := '00000000-0000-0000-0000-000000000000'::uuid;
    end if;
  end if;
  insert into internal.api_meter (principal, project_id, minute, calls, bytes, writes)
  values (who, pk, m, p_calls, p_bytes, p_writes)
  on conflict (principal, project_id, minute) do update
    set calls = internal.api_meter.calls + excluded.calls, bytes = internal.api_meter.bytes + excluded.bytes,
        writes = internal.api_meter.writes + excluded.writes;
  return jsonb_build_object('allowed', true, 'reason', null, 'retry_after', null);
end $$;
