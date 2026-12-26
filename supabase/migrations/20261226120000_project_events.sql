-- The project event log (BACKLOG 3.88; build pack slice 1). One row per change to one row of a tracked project table:
-- who (actor_user, actor_agent), how (source, surface, request_id, sandbox_id), what (table_name, row_id, op, cols)
-- and short before/after hashes. No content. Append-only: no role updates or deletes an event. The only deletes are
-- the 30-day retention job (internal.prune_project_events) and the project-delete cascade; the only update is the
-- foreign key setting actor_user to null when that person's account is deleted. Readable by the project's shapers
-- (and per-table capabilities); written only by the definer triggers below. Private-layer tables (intake_items,
-- brain_decisions, notes) are never tracked. A writer who cannot open the project (moderation, another definer RPC)
-- is recorded as no one with source 'job', so the log never names a person the project cannot see.
-- Feed order is (txid, id), read only below the oldest running transaction, so a reader never skips an event that
-- commits late.

CREATE TABLE public.project_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  txid xid8 NOT NULL DEFAULT pg_current_xact_id(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  at timestamptz NOT NULL DEFAULT now(),
  actor_user uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_agent uuid,
  sandbox_id uuid,
  source text NOT NULL DEFAULT 'ui' CHECK (source IN ('ui', 'api', 'mcp', 'job')),
  surface text CHECK (surface ~ '^[a-z][a-z0-9_]{0,31}$'),
  table_name text NOT NULL CHECK (table_name ~ '^[a-z][a-z0-9_]{0,62}$'),
  row_id uuid NOT NULL,
  op text NOT NULL CHECK (op IN ('insert', 'update', 'delete')),
  cols text[] NOT NULL DEFAULT '{}' CHECK (cardinality(cols) <= 64),
  before_hash text CHECK (before_hash ~ '^[0-9a-f]{16}$'),
  after_hash text CHECK (after_hash ~ '^[0-9a-f]{16}$'),
  request_id uuid,
  CONSTRAINT project_events_hashes CHECK (
    (op = 'insert' AND before_hash IS NULL AND after_hash IS NOT NULL)
    OR (op = 'update' AND before_hash IS NOT NULL AND after_hash IS NOT NULL AND cardinality(cols) > 0)
    OR (op = 'delete' AND before_hash IS NOT NULL AND after_hash IS NULL))
);
CREATE INDEX project_events_project_idx ON public.project_events (project_id, id DESC);
CREATE INDEX project_events_feed_idx ON public.project_events (project_id, txid, id);
CREATE INDEX project_events_row_idx ON public.project_events (table_name, row_id, id DESC);
CREATE INDEX project_events_actor_idx ON public.project_events (actor_user);
CREATE INDEX project_events_at_idx ON public.project_events (at);

ALTER TABLE public.project_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "project events read" ON public.project_events FOR SELECT TO authenticated
  USING (internal.can_shape_project(project_id) AND (case table_name
    when 'budget_items' then internal.has_capability(project_id, 'budget.read')
    when 'production_records' then internal.has_capability(project_id, 'budget.read')
    when 'project_documents' then internal.has_capability(project_id, 'paperwork.read')
    else true end));
REVOKE ALL ON public.project_events FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.project_events TO authenticated;

-- Append-only, for every role: one update is allowed, the foreign key nulling actor_user when an account is deleted.
CREATE FUNCTION internal.project_events_guard_update() RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
begin
  if old.actor_user is not null and new.actor_user is null
     and (to_jsonb(new) - 'actor_user') = (to_jsonb(old) - 'actor_user') then
    return new;
  end if;
  raise exception 'project_events is append-only' using errcode = '42501';
end $$;
CREATE FUNCTION internal.project_events_guard_truncate() RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
begin
  raise exception 'project_events is append-only' using errcode = '42501';
end $$;
CREATE TRIGGER project_events_append_only BEFORE UPDATE ON public.project_events
  FOR EACH ROW EXECUTE FUNCTION internal.project_events_guard_update();
CREATE TRIGGER project_events_no_truncate BEFORE TRUNCATE ON public.project_events
  FOR EACH STATEMENT EXECUTE FUNCTION internal.project_events_guard_truncate();
REVOKE ALL ON FUNCTION internal.project_events_guard_update(), internal.project_events_guard_truncate()
  FROM PUBLIC, anon, authenticated;

CREATE TABLE internal.row_heads (
  table_name text NOT NULL,
  row_id uuid NOT NULL,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  event_id bigint NOT NULL,
  PRIMARY KEY (table_name, row_id)
);
CREATE INDEX row_heads_project_idx ON internal.row_heads (project_id);
CREATE INDEX row_heads_event_idx ON internal.row_heads (event_id);
REVOKE ALL ON internal.row_heads FROM PUBLIC, anon, authenticated;

CREATE TABLE internal.project_event_horizon (
  project_id uuid PRIMARY KEY REFERENCES public.projects(id) ON DELETE CASCADE,
  pruned_txid xid8 NOT NULL,
  pruned_id bigint NOT NULL,
  pruned_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON internal.project_event_horizon FROM PUBLIC, anon, authenticated;

-- Who and how, from the request. None of these raises: a missing or malformed value reads as null.
CREATE FUNCTION internal.request_header(name text) RETURNS text LANGUAGE sql STABLE SET search_path TO '' AS $$
  select nullif(current_setting('request.headers', true), '')::jsonb ->> name
$$;
CREATE FUNCTION internal.current_agent() RETURNS uuid LANGUAGE sql STABLE SET search_path TO '' AS $$
  select case when v ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then v::uuid end
  from (select nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'cav_agent' as v) s
$$;
CREATE FUNCTION internal.current_setting_uuid(name text) RETURNS uuid LANGUAGE sql STABLE SET search_path TO '' AS $$
  select case when v ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then v::uuid end
  from (select lower(current_setting(name, true)) as v) s
$$;
CREATE FUNCTION internal.current_request() RETURNS uuid LANGUAGE sql STABLE SET search_path TO '' AS $$
  select case when v ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then v::uuid end
  from (select lower(coalesce(nullif(current_setting('cavern.request', true), ''),
                              internal.request_header('x-cavern-request'))) as v) s
$$;
CREATE FUNCTION internal.current_surface() RETURNS text LANGUAGE sql STABLE SET search_path TO '' AS $$
  select case when v ~ '^[a-z][a-z0-9_]{0,31}$' then v end
  from (select coalesce(nullif(current_setting('cavern.surface', true), ''),
                        internal.request_header('x-cavern-surface')) as v) s
$$;
CREATE FUNCTION internal.current_source() RETURNS text LANGUAGE sql STABLE SET search_path TO '' AS $$
  select case
    when s in ('api', 'mcp', 'job') then s
    when (select auth.uid()) is null then 'job'
    else 'ui' end
  from (select current_setting('cavern.source', true) as s) x
$$;
-- The signed-in person, while their account exists. Account deletion runs as the person and cascades through their crew
-- rows and the rows that point at them; those changes are logged as no one (source 'job'), because an event naming
-- the account being deleted would fail its own foreign key and stop the deletion.
CREATE FUNCTION internal.current_actor() RETURNS uuid LANGUAGE sql STABLE SET search_path TO '' AS $$
  select u.id from auth.users u where u.id = (select auth.uid())
$$;
REVOKE ALL ON FUNCTION internal.request_header(text), internal.current_agent(), internal.current_setting_uuid(text),
  internal.current_request(), internal.current_surface(), internal.current_source(), internal.current_actor()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION internal.current_agent() TO authenticated;   -- thread-1 M3's restrictive policies call it

-- Inserts and deletes are logged per statement (set-based: a 2,000-row import is one insert-select), updates per row
-- (they need a column diff). Rows whose project no longer exists are skipped, so a project delete's cascade never
-- trips the log's foreign key. A person is named only if they can open the project, or the row is their own crew row.
CREATE FUNCTION internal.log_event_insert() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
declare uid uuid := internal.current_actor();
begin
  with r as (
    select (j->>'id')::uuid as row_id,
           case when tg_table_name = 'projects' then (j->>'id')::uuid else (j->>'project_id')::uuid end as pid,
           (tg_table_name = 'project_crew' and (j->>'user_id')::uuid is not distinct from uid) as own,
           left(md5(j::text), 16) as h
      from (select to_jsonb(n) as j from new_rows n) s
  ), p as (
    select x.pid, (uid is not null and internal.can_access_project(x.pid)) as member
      from (select distinct r.pid from r join public.projects pr on pr.id = r.pid) x
  ), ins as (
    insert into public.project_events
      (project_id, actor_user, actor_agent, sandbox_id, source, surface, table_name, row_id, op, after_hash, request_id)
    select r.pid,
           case when p.member or (uid is not null and r.own) then uid end,
           internal.current_agent(), internal.current_setting_uuid('cavern.sandbox'),
           case when uid is distinct from (select auth.uid()) or (uid is not null and not (p.member or r.own)) then 'job'
                else internal.current_source() end,
           internal.current_surface(), tg_table_name, r.row_id, 'insert', r.h, internal.current_request()
      from r join p on p.pid = r.pid
    returning id, project_id, row_id
  )
  insert into internal.row_heads (table_name, row_id, project_id, event_id)
  select tg_table_name, ins.row_id, ins.project_id, ins.id from ins
  on conflict (table_name, row_id) do update set event_id = excluded.event_id, project_id = excluded.project_id;
  return null;
end $$;

CREATE FUNCTION internal.log_event_delete() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
declare uid uuid := internal.current_actor();
begin
  with r as (
    select (j->>'id')::uuid as row_id,
           case when tg_table_name = 'projects' then (j->>'id')::uuid else (j->>'project_id')::uuid end as pid,
           (tg_table_name = 'project_crew' and (j->>'user_id')::uuid is not distinct from uid) as own,
           left(md5(j::text), 16) as h
      from (select to_jsonb(o) as j from old_rows o) s
  ), p as (
    select x.pid, (uid is not null and internal.can_access_project(x.pid)) as member
      from (select distinct r.pid from r join public.projects pr on pr.id = r.pid) x
  ), ins as (
    insert into public.project_events
      (project_id, actor_user, actor_agent, sandbox_id, source, surface, table_name, row_id, op, before_hash, request_id)
    select r.pid,
           case when p.member or (uid is not null and r.own) then uid end,
           internal.current_agent(), internal.current_setting_uuid('cavern.sandbox'),
           case when uid is distinct from (select auth.uid()) or (uid is not null and not (p.member or r.own)) then 'job'
                else internal.current_source() end,
           internal.current_surface(), tg_table_name, r.row_id, 'delete', r.h, internal.current_request()
      from r join p on p.pid = r.pid
    returning id, project_id, row_id
  )
  insert into internal.row_heads (table_name, row_id, project_id, event_id)
  select tg_table_name, ins.row_id, ins.project_id, ins.id from ins
  on conflict (table_name, row_id) do update set event_id = excluded.event_id, project_id = excluded.project_id;
  return null;
end $$;

CREATE FUNCTION internal.log_event_update() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
declare
  o jsonb := to_jsonb(old);
  n jsonb := to_jsonb(new);
  pid uuid := case when tg_table_name = 'projects' then (n->>'id')::uuid else (n->>'project_id')::uuid end;
  uid uuid := internal.current_actor();
  named boolean;
  c text[];
  eid bigint;
begin
  if pid is null then return null; end if;                   -- a script with no project
  select coalesce(array_agg(e.k order by e.k), '{}') into c
    from jsonb_each(n) as e(k, v)
   where e.k <> 'updated_at' and e.v is distinct from (o -> e.k);
  if cardinality(c) = 0 then return null; end if;            -- a no-op save is not a change
  if not exists (select 1 from public.projects p where p.id = pid) then return null; end if;
  named := uid is not null and (internal.can_access_project(pid)
           or (tg_table_name = 'project_crew' and (n->>'user_id')::uuid is not distinct from uid));
  insert into public.project_events
    (project_id, actor_user, actor_agent, sandbox_id, source, surface, table_name, row_id, op, cols,
     before_hash, after_hash, request_id)
  values (pid, case when named then uid end, internal.current_agent(), internal.current_setting_uuid('cavern.sandbox'),
          case when uid is distinct from (select auth.uid()) or (uid is not null and not named) then 'job'
               else internal.current_source() end,
          internal.current_surface(), tg_table_name, (n->>'id')::uuid, 'update', c[1:64],
          left(md5(o::text), 16), left(md5(n::text), 16), internal.current_request())
  returning id into eid;
  insert into internal.row_heads (table_name, row_id, project_id, event_id)
  values (tg_table_name, (n->>'id')::uuid, pid, eid)
  on conflict (table_name, row_id) do update set event_id = excluded.event_id, project_id = excluded.project_id;
  return null;
end $$;
REVOKE ALL ON FUNCTION internal.log_event_insert(), internal.log_event_delete(), internal.log_event_update()
  FROM PUBLIC, anon, authenticated;

DO $$
declare t text;
begin
  foreach t in array array['projects', 'project_crew', 'scenes', 'characters', 'project_locations', 'shoot_days',
    'project_tasks', 'project_documents', 'media', 'project_items', 'links', 'mood_boards', 'mood_board_items',
    'breakdown_elements', 'budget_items', 'production_records', 'shots', 'scripts']
  loop
    execute format('CREATE TRIGGER project_events_ins AFTER INSERT ON public.%I REFERENCING NEW TABLE AS new_rows '
                   'FOR EACH STATEMENT EXECUTE FUNCTION internal.log_event_insert()', t);
    execute format('CREATE TRIGGER project_events_del AFTER DELETE ON public.%I REFERENCING OLD TABLE AS old_rows '
                   'FOR EACH STATEMENT EXECUTE FUNCTION internal.log_event_delete()', t);
    execute format('CREATE TRIGGER project_events_upd AFTER UPDATE ON public.%I '
                   'FOR EACH ROW EXECUTE FUNCTION internal.log_event_update()', t);
  end loop;
end $$;

-- The page's read: newest first, with the person's username and the thing's label where it still has one. Invoker:
-- RLS on project_events (shapers), profiles and entities decides what comes back.
CREATE FUNCTION public.project_changes(p_project uuid, p_before bigint DEFAULT NULL, p_limit integer DEFAULT 50)
RETURNS TABLE (id bigint, txid xid8, at timestamptz, actor_user uuid, actor_name text, actor_agent uuid, source text,
               surface text, table_name text, row_id uuid, op text, cols text[], label text, sandbox_id uuid)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path TO '' AS $$
  select e.id, e.txid, e.at, e.actor_user, pr.username, e.actor_agent, e.source, e.surface, e.table_name, e.row_id,
         e.op, e.cols, en.label, e.sandbox_id
    from public.project_events e
    left join public.profiles pr on pr.id = e.actor_user
    left join public.entities en on en.id = e.row_id and en.project_id = e.project_id
   where e.project_id = p_project and (p_before is null or e.id < p_before)
   order by e.id desc
   limit least(greatest(coalesce(p_limit, 50), 1), 200)
$$;

-- The feed: oldest first in commit-safe order, only events of transactions that have finished, so a reader that
-- keeps the last (txid, id) it got never skips one that commits later.
CREATE FUNCTION public.project_events_since(p_project uuid, p_after_txid xid8 DEFAULT NULL,
  p_after_id bigint DEFAULT NULL, p_limit integer DEFAULT 200)
RETURNS TABLE (id bigint, txid xid8, at timestamptz, actor_user uuid, actor_name text, actor_agent uuid, source text,
               surface text, table_name text, row_id uuid, op text, cols text[], label text, sandbox_id uuid)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path TO '' AS $$
  select e.id, e.txid, e.at, e.actor_user, pr.username, e.actor_agent, e.source, e.surface, e.table_name, e.row_id,
         e.op, e.cols, en.label, e.sandbox_id
    from public.project_events e
    left join public.profiles pr on pr.id = e.actor_user
    left join public.entities en on en.id = e.row_id and en.project_id = e.project_id
   where e.project_id = p_project
     and e.txid < pg_snapshot_xmin(pg_current_snapshot())
     and (p_after_txid is null or (e.txid, e.id) > (p_after_txid, coalesce(p_after_id, 0)))
   order by e.txid, e.id
   limit least(greatest(coalesce(p_limit, 200), 1), 200)
$$;

-- Can the caller read this project's log, and where retention has cut it (both null when it never has).
-- held_back: the project has committed events the feed is still holding because an older transaction is open.
CREATE FUNCTION public.project_event_access(p_project uuid)
RETURNS TABLE (can_read boolean, horizon_txid xid8, horizon_id bigint, held_back boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  select a.ok, case when a.ok then h.pruned_txid end, case when a.ok then h.pruned_id end,
         a.ok and exists (select 1 from public.project_events e
                           where e.project_id = p_project and e.txid >= pg_snapshot_xmin(pg_current_snapshot()))
    from (select internal.can_shape_project(p_project) as ok) a
    left join internal.project_event_horizon h on h.project_id = p_project
$$;
REVOKE ALL ON FUNCTION public.project_changes(uuid, bigint, integer),
  public.project_events_since(uuid, xid8, bigint, integer), public.project_event_access(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.project_changes(uuid, bigint, integer),
  public.project_events_since(uuid, xid8, bigint, integer), public.project_event_access(uuid) TO authenticated;

-- Retention (D5 default): 30 days of full history; a row's head is kept for ever, because it is the row's version.
-- At most 20,000 rows a run; returns how many it removed. The newest (txid, id) removed per project becomes that
-- project's horizon.
CREATE FUNCTION internal.prune_project_events() RETURNS integer LANGUAGE plpgsql SET search_path TO '' AS $$
declare n integer;
begin
  with doomed as (
    select e.id from public.project_events e
     where e.at < now() - interval '30 days'
       and not exists (select 1 from internal.row_heads h where h.event_id = e.id)
     order by e.id limit 20000
  ), gone as (
    delete from public.project_events e using doomed d where e.id = d.id
    returning e.project_id, e.txid, e.id
  ), top as (
    select distinct on (g.project_id) g.project_id, g.txid, g.id from gone g
     order by g.project_id, g.txid desc, g.id desc
  ), horizon as (
    insert into internal.project_event_horizon (project_id, pruned_txid, pruned_id)
    select t.project_id, t.txid, t.id from top t
    on conflict (project_id) do update set pruned_txid = excluded.pruned_txid, pruned_id = excluded.pruned_id,
      pruned_at = now()
    where (internal.project_event_horizon.pruned_txid, internal.project_event_horizon.pruned_id)
          < (excluded.pruned_txid, excluded.pruned_id)
    returning 1
  )
  select count(*) into n from gone;
  return n;
end $$;
REVOKE ALL ON FUNCTION internal.prune_project_events() FROM PUBLIC, anon, authenticated;
SELECT cron.schedule('project-events-retention', '17 4 * * *', $$ select internal.prune_project_events() $$);
