# 2026-12-28 — Agent routes (BACKLOG 3.88 slice 10b)

**What:** the person-only agent management routes of build pack 10-13 §1.5; no screen, no migration, no change to sessions.

- `GET /api/v1/agents`: the person's agents (live, expired, revoked) with their grants (project title, scope, label, apply mode) and every scope with its label, capability and shapers-only mark.
- `POST /api/v1/agents` `{ name: 1..60, kind: 'mcp' | 'api', days: 1..90 = 30 }`: a token `cav_` + eight characters uniform over `[a-z0-9]` (rejection sampling from `randomBytes`) + `_` + 32 random bytes as base64url; only its SHA-256 goes to `agent_register` (the same `hashToken` the session lookup uses); `201 { id, prefix, expires_at, token }`, no-store; the eleventh live agent is `409 agent_limit`.
- `POST /api/v1/agents/{aid}/revoke`: 204, also when already revoked; 404 for an agent that is not the person's (checked first, since `agent_revoke` itself changes nothing silently).
- `PUT /api/v1/agents/{aid}/grants` `{ project_id, scope, apply_mode? }`: `agent_grant` (with no `apply_mode`, an existing grant keeps its own; a new one is `review`), then the agent's grants on that project. `not_allowed` becomes `needs_shaping` or `missing_capability` from the scope's own row in the mirror; `agents_off`, `direct_needs_owner` are 403; `unknown_scope` 400; `not_found` 404.
- `DELETE /api/v1/agents/{aid}/grants?project=&scope=`: `agent_ungrant`, 204 (its owner, or the project's creator for any agent on their project).
- `GET /api/v1/projects/{pid}/agents` and `PUT …/agents/policy`: the creator only (404 otherwise); the policy is read from `settings.agents` exactly as `internal.agent_policy` reads it (absent: the default, flagged `is_default`; unknown: `off`) and written through `patch_project_settings`.
- All seven names are in `ENDPOINT_SCOPES` and `PERSON_ONLY` (`lib/api/scopes.ts`), so an agent's bearer is `403 people_only` before any read; each takes from the meter (`lib/api/limits.ts`: reads one call, writes one call and one write). The `agents` flag gates `/api/v1/agents` in the proxy and every handler (`agentsOnFor`; in production's `admins` mode the person's own `is_admin`); the project routes have only the handler's check.
- `lib/api/agent-scopes.ts`: the labels, capabilities and shapers-only marks of `internal.api_scopes` (unreadable by signed-in callers), with a parity test against the migration's INSERT, and the policy reader. `lib/api/errors.ts` gains `conflict` (409).

**Departures from the pack:** the reason for a person-only refusal is `people_only` (the code's), not `person_only`; the writes are five, not four, and all weigh one call and one write; the project agents' items are `{ agent_id, name, owner_id, owner_username, scopes: [{ scope, label }], apply_modes, last_used_at, live }`, from `project_agents`' real columns.

**Verified:** `npm run typecheck`, `npm run lint` (no new warnings), `npm run test` (unit: token shape and alphabet, rejection sampling, hash against `parseBearer`, the schemas, the error mapping, every route person-only for an agent, the handlers against a stand-in client). `tests/integration/api-agents-routes.test.ts` is written for the local stack and was not run here.

**Next:** Settings › Agents and Project › Agents (backlog 3.88, slice 10).
