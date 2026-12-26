-- Agents and grants, the core (BACKLOG 3.88 slice 9; build pack 7-9 M3', with Π2, Π3 and Π5 of pack 10-13).
-- An agent is a principal owned by one person. Its secret is made by the server, shown once, and only its SHA-256 is
-- kept. An agent reaches data as its owner, under its owner's RLS, narrowed by its grants: each grant is one scope on
-- one project, and a scope that needs a capability needs the owner to hold it. No agent can make a request until
-- slice 10 mints sessions; until then this is schema and checks only. The per-table agent layer (owner decision O5)
-- is a later migration; internal.agent_may and public.agent_can are the checks both of its branches use.
CREATE TABLE public.agents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 60),
  kind text NOT NULL DEFAULT 'mcp' CHECK (kind IN ('mcp', 'api', 'in_app')),
  token_prefix text NOT NULL CHECK (token_prefix ~ '^cav_[a-z0-9]{8}$'),
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  last_used_at timestamptz,
  revoked_at timestamptz,
  CONSTRAINT agents_ttl CHECK (expires_at > created_at AND expires_at <= created_at + interval '90 days')
);
CREATE INDEX agents_owner_idx ON public.agents (owner_id);
ALTER TABLE public.agents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "agents read" ON public.agents FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()));
REVOKE ALL ON public.agents FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, owner_id, name, kind, token_prefix, created_at, expires_at, last_used_at, revoked_at)
  ON public.agents TO authenticated;                       -- never token_hash

-- The scopes an agent can hold. `capability` null = any member may grant it (reads of the shared core).
CREATE TABLE internal.api_scopes (
  scope text PRIMARY KEY CHECK (scope ~ '^[a-z]+\.(read|write)$'),
  capability text REFERENCES public.capabilities(key) ON UPDATE CASCADE,
  shaper_only boolean NOT NULL DEFAULT false,
  label text NOT NULL
);
INSERT INTO internal.api_scopes (scope, capability, shaper_only, label) VALUES
  ('project.read',   NULL, false, 'Read the project''s things, links and summary'),
  ('events.read',    NULL, true,  'Read the project''s change log'),
  ('items.read',     NULL, false, 'Read things and links'),
  ('items.write',    NULL, false, 'Propose things and links'),
  ('library.read',   NULL, false, 'Read the Library and boards'),
  ('library.write',  'media.write', false, 'Propose Library and board changes'),
  ('script.read',    NULL, false, 'Read scripts and scenes'),
  ('script.write',   'script.write', false, 'Propose script and scene changes'),
  ('breakdown.read', NULL, false, 'Read the breakdown'),
  ('breakdown.write','breakdown.write', false, 'Propose breakdown changes'),
  ('schedule.read',  NULL, false, 'Read the schedule'),
  ('schedule.write', 'schedule.write', false, 'Propose schedule changes'),
  ('budget.read',    'budget.read', false, 'Read the budget'),
  ('budget.write',   'budget.write', false, 'Propose budget changes'),
  ('intake.read',    NULL, false, 'Read my own intake on this project'),
  ('intake.write',   NULL, false, 'Add to my own intake on this project');
REVOKE ALL ON internal.api_scopes FROM PUBLIC, anon, authenticated;

CREATE TABLE public.agent_grants (
  agent_id uuid NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  scope text NOT NULL REFERENCES internal.api_scopes(scope),
  apply_mode text NOT NULL DEFAULT 'review' CHECK (apply_mode IN ('review', 'direct')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (agent_id, project_id, scope)
);
CREATE INDEX agent_grants_project_idx ON public.agent_grants (project_id);
CREATE INDEX agent_grants_scope_idx ON public.agent_grants (scope);
ALTER TABLE public.agent_grants ENABLE ROW LEVEL SECURITY;
-- Its owner sees their agent's grants; the project's creator sees every agent granted onto their project.
CREATE POLICY "agent grants read" ON public.agent_grants FOR SELECT TO authenticated USING (
  internal.is_project_creator(project_id)
  OR EXISTS (SELECT 1 FROM public.agents a WHERE a.id = agent_grants.agent_id AND a.owner_id = (SELECT auth.uid())));
REVOKE ALL ON public.agent_grants FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.agent_grants TO authenticated;

-- Π2: no foreign key from the event log to agents. The log's append-only guard refuses the UPDATE that ON DELETE SET
-- NULL would make, which would stop an account with an agent from being deleted. The log keeps the id; a reader
-- joins with left join and shows a removed agent when the row is gone.
CREATE INDEX project_events_agent_idx ON public.project_events (actor_agent) WHERE actor_agent IS NOT NULL;

-- Λ21: the default when a project's creator has not chosen (owner decision O6; the pack's default). One literal.
CREATE FUNCTION internal.agent_default_policy() RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  select 'members'
$$;
-- Π3: the creator's choice, failing closed on an unknown value ('Off' is not 'off': agents stay off).
CREATE FUNCTION internal.agent_policy(pid uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO '' AS $$
  select case
    when s.v is null then internal.agent_default_policy()
    when s.v in ('members', 'owner', 'off') then s.v
    else 'off' end
  from (select (select p.settings->>'agents' from public.projects p where p.id = pid) as v) s
$$;

-- Whether the agent's owner may still hold this scope on this project, checked every time it is used, not only when it
-- was granted: they can open the project; agents are not off there, and not owner-only unless they created it; a
-- shaper-only scope needs them to shape; a scope with a capability needs them to hold it. Caller is the owner.
CREATE FUNCTION internal.agent_scope_holds(pid uuid, sc text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO '' AS $$
  select internal.can_access_project(pid)
     and case internal.agent_policy(pid)
           when 'members' then true
           when 'owner' then internal.is_project_creator(pid)
           else false end
     and exists (select 1 from internal.api_scopes s
                  where s.scope = sc
                    and (not s.shaper_only or internal.can_shape_project(pid))
                    and (s.capability is null or internal.has_capability(pid, s.capability)))
$$;
-- True for a person's own request; for an agent's request, true only with a live grant of that scope on that project,
-- an agent still owned by the caller, and a scope its owner may still hold there (agent_scope_holds).
CREATE FUNCTION internal.agent_may(pid uuid, sc text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO '' AS $$
  select internal.current_agent() is null or (
    exists (select 1 from public.agent_grants g join public.agents a on a.id = g.agent_id
             where g.agent_id = internal.current_agent() and g.project_id = pid and g.scope = sc
               and a.owner_id = (select auth.uid()) and a.revoked_at is null and a.expires_at > now())
    and internal.agent_scope_holds(pid, sc))
$$;
-- Λ18: for a table with no project column, an agent holding the scope on any project where it still holds passes.
CREATE FUNCTION internal.agent_has_any(sc text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO '' AS $$
  select internal.current_agent() is null or exists (
    select 1 from public.agent_grants g join public.agents a on a.id = g.agent_id
     where g.agent_id = internal.current_agent() and g.scope = sc
       and a.owner_id = (select auth.uid()) and a.revoked_at is null and a.expires_at > now()
       and internal.agent_scope_holds(g.project_id, sc))
$$;
-- Π5: the handlers' one early scope check. Definer so it can reach the internal schema (signed-in callers hold no
-- USAGE on it); it answers only for the caller, whose id and agent claim it reads from the request.
CREATE FUNCTION public.agent_can(p_project uuid, p_scope text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO '' AS $$
  select internal.agent_may(p_project, p_scope)
$$;
-- The policy readers are called only from the definer checks, so nobody else may call them (a project's setting is
-- not an outsider's to read). agent_may and agent_has_any stay callable: the per-table layer's policies call them.
REVOKE ALL ON FUNCTION internal.agent_default_policy(), internal.agent_policy(uuid), internal.agent_scope_holds(uuid, text),
  internal.agent_may(uuid, text), internal.agent_has_any(text), public.agent_can(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION internal.agent_may(uuid, text), internal.agent_has_any(text), public.agent_can(uuid, text)
  TO authenticated;

-- Writes to agents and grants go only through these, and only from a person (never from an agent's request).
CREATE FUNCTION public.agent_register(p_name text, p_kind text, p_prefix text, p_hash text, p_days integer)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
declare uid uuid := (select auth.uid()); aid uuid;
begin
  if uid is null or internal.current_agent() is not null then raise exception 'not_allowed' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('agents:' || uid::text, 0));
  if (select count(*) from public.agents a where a.owner_id = uid and a.revoked_at is null and a.expires_at > now()) >= 10 then
    raise exception 'agent_limit' using errcode = 'P0001', hint = 'At most 10 live agents.';
  end if;
  insert into public.agents (owner_id, name, kind, token_prefix, token_hash, expires_at)
  values (uid, btrim(p_name), p_kind, p_prefix, p_hash,
          now() + make_interval(days => least(greatest(coalesce(p_days, 30), 1), 90)))
  returning id into aid;
  return aid;
end $$;

CREATE FUNCTION public.agent_revoke(p_agent uuid) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$
  update public.agents set revoked_at = now()
   where id = p_agent and owner_id = (select auth.uid()) and internal.current_agent() is null and revoked_at is null
$$;

CREATE FUNCTION public.agent_grant(p_agent uuid, p_project uuid, p_scope text, p_apply_mode text DEFAULT 'review')
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
declare uid uuid := (select auth.uid()); s record; pol text;
begin
  if uid is null or internal.current_agent() is not null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if not exists (select 1 from public.agents a where a.id = p_agent and a.owner_id = uid
                  and a.revoked_at is null and a.expires_at > now()) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if not internal.can_access_project(p_project) then raise exception 'not_found' using errcode = 'P0002'; end if;
  pol := internal.agent_policy(p_project);
  if pol = 'off' or (pol = 'owner' and not internal.is_project_creator(p_project)) then
    raise exception 'agents_off' using errcode = '42501';
  end if;
  select * into s from internal.api_scopes where scope = p_scope;
  if not found then raise exception 'unknown_scope' using errcode = '22023'; end if;
  if s.shaper_only and not internal.can_shape_project(p_project) then raise exception 'not_allowed' using errcode = '42501'; end if;
  if s.capability is not null and not internal.has_capability(p_project, s.capability) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if coalesce(p_apply_mode, 'review') not in ('review', 'direct') then
    raise exception 'bad_apply_mode' using errcode = '22023';
  end if;
  if p_apply_mode = 'direct' and not internal.is_project_creator(p_project) then
    raise exception 'direct_needs_owner' using errcode = '42501';    -- only the project's creator lets an agent skip review
  end if;
  insert into public.agent_grants (agent_id, project_id, scope, apply_mode)
  values (p_agent, p_project, p_scope, coalesce(p_apply_mode, 'review'))
  on conflict (agent_id, project_id, scope) do update set apply_mode = excluded.apply_mode;
  -- A write scope brings its read scope.
  if p_scope like '%.write' then
    insert into public.agent_grants (agent_id, project_id, scope)
    values (p_agent, p_project, replace(p_scope, '.write', '.read'))
    on conflict do nothing;
  end if;
end $$;

CREATE FUNCTION public.agent_ungrant(p_agent uuid, p_project uuid, p_scope text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$
  delete from public.agent_grants g using public.agents a
   where g.agent_id = p_agent and g.project_id = p_project and g.scope = p_scope
     and a.id = g.agent_id and internal.current_agent() is null
     and (a.owner_id = (select auth.uid()) or internal.is_project_creator(p_project))
$$;

-- Token lookup for the API server only (service role). Returns the owner and agent; touches last_used_at at most
-- once a minute.
CREATE FUNCTION public.agent_session(p_hash text) RETURNS TABLE (agent_id uuid, owner_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
begin
  return query
  update public.agents a set last_used_at = now()
   where a.token_hash = p_hash and a.revoked_at is null and a.expires_at > now()
     and (a.last_used_at is null or a.last_used_at < now() - interval '1 minute')
  returning a.id, a.owner_id;
  if not found then
    return query select a.id, a.owner_id from public.agents a
      where a.token_hash = p_hash and a.revoked_at is null and a.expires_at > now();
  end if;
end $$;

REVOKE ALL ON FUNCTION public.agent_register(text, text, text, text, integer), public.agent_revoke(uuid),
  public.agent_grant(uuid, uuid, text, text), public.agent_ungrant(uuid, uuid, text), public.agent_session(text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agent_register(text, text, text, text, integer), public.agent_revoke(uuid),
  public.agent_grant(uuid, uuid, text, text), public.agent_ungrant(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.agent_session(text) TO service_role;
