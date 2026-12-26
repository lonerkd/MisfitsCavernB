# 2026-12-26: agents and grants, the core (BACKLOG 3.88, slice 9)

Migration `20261227000500_agents.sql`, from the owner's build pack 7-9 (M3′) with the fixes pack 10-13 makes to it
before it is built: Π2 (no foreign key from `project_events.actor_agent` to `agents`: the log's append-only guard would
refuse the `ON DELETE SET NULL` update and stop an account with an agent from being deleted), Π3
(`internal.agent_policy`, which reads a project's `settings.agents` and treats an unknown value as `off`) and Π5
(`public.agent_can` in either branch, the handlers' one early check).

What is in it: `public.agents` (the owner sees every column but `token_hash`; writes only through the functions),
`internal.api_scopes` (16 scopes, some needing a capability, `events.read` shaper-only), `public.agent_grants` (the
agent's owner and the project's creator see them), `internal.agent_may`, `internal.agent_has_any`, `public.agent_can`,
and `agent_register` (10 live a person, 1 to 90 days), `agent_revoke`, `agent_grant` (a write scope brings its read
scope; `direct` only for the project's creator), `agent_ungrant`, `agent_session` (service role only). An agent's request
can register, grant, revoke or ungrant nothing.

Not in it, on purpose: the per-table agent layer. That is owner decision O5 (a restrictive rule on every table, or the
scope checked only in the API code); it is its own migration once he chooses. No agent can make a request until slice 10
mints sessions, so the core alone opens nothing. O6 (who may connect an agent when the creator has not chosen) uses the
pack's default, `members`, written once in `internal.agent_default_policy()`; the other answer is one literal.

Changes from the pack, two of them from an independent review before the PR: a grant is checked again every time it is
used (`internal.agent_scope_holds`: the owner can still open the project, agents are not off and not owner-only unless
they created it, a shaper-only scope needs them to shape, a capability scope needs the capability), so a crew member
removed, demoted, or cut by a later owner-only switch takes their agents' access with them, where the pack checked
these rules only when granting; `agent_has_any` uses the same check per project; and `agent_register` takes an advisory lock per person so two registrations at once cannot
both pass the ten-agent count. `internal.agent_policy` and `internal.agent_default_policy` are callable by nobody but
the checks.

Tests: `tests/integration/agents.test.ts`. An agent's request is played as PostgREST plays it (role `authenticated`
with the owner's id and a `cav_agent` claim, rolled back), so no token is signed and no secret is read.

Left for later, from the same review: `agent_register` takes the token's hash from the caller (slice 10's route makes the
token on the server and calls it, but a person calling the function directly can pick a weak token for their own agent;
slice 10 can move registration to the service role), and `patch_project_settings` does not refuse an agent's request,
which the per-table layer or slice 10 must close before any token can exist.

**Verified:** see the PR's Verified line.
