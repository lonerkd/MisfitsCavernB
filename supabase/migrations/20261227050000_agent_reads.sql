-- Agent reads for the screens and the API (BACKLOG 3.88, slice 10 P10a; build pack 10-13 M10′). Two read-only definer
-- functions; no table, no grant on a table and no row changed. internal.agent_policy, public.agent_can and the event
-- log without a foreign key to agents (Π2, Π3, Π5) are already in 20261227000500.

-- Π9: the calling agent's own description: who it is and what it holds on projects that have not switched agents off.
-- Null for a person's request, and for an agent that is revoked, expired or not its owner's any more.
CREATE FUNCTION public.agent_whoami() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  select case when internal.current_agent() is null then null else (
    select jsonb_build_object(
      'id', a.id, 'name', a.name, 'kind', a.kind, 'expires_at', a.expires_at,
      'grants', coalesce((select jsonb_agg(jsonb_build_object('project_id', g.project_id, 'scope', g.scope,
                                                              'apply_mode', g.apply_mode) order by g.project_id, g.scope)
                          from public.agent_grants g
                          where g.agent_id = a.id and internal.agent_policy(g.project_id) <> 'off'), '[]'::jsonb))
    from public.agents a
    where a.id = internal.current_agent() and a.owner_id = (select auth.uid())
      and a.revoked_at is null and a.expires_at > now()) end
$$;
REVOKE ALL ON FUNCTION public.agent_whoami() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agent_whoami() TO authenticated;

-- Π8: every agent granted onto a project, for the project's creator only, from a person's request. Names and scopes,
-- never a token column.
CREATE FUNCTION public.project_agents(p_project uuid)
RETURNS TABLE (agent_id uuid, agent_name text, owner_id uuid, owner_username text, scopes text[],
               apply_modes text[], last_used_at timestamptz, live boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  select a.id, a.name, a.owner_id, pr.username,
         array_agg(g.scope order by g.scope), array_agg(distinct g.apply_mode),
         a.last_used_at, (a.revoked_at is null and a.expires_at > now())
    from public.agent_grants g
    join public.agents a on a.id = g.agent_id
    left join public.profiles pr on pr.id = a.owner_id
   where g.project_id = p_project
     and internal.current_agent() is null
     and internal.is_project_creator(p_project)
   group by a.id, a.name, a.owner_id, pr.username, a.last_used_at, a.revoked_at, a.expires_at
   order by a.name, a.id
$$;
REVOKE ALL ON FUNCTION public.project_agents(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.project_agents(uuid) TO authenticated;
