# 2026-12-26: agent sessions, the first part of slice 10b (BACKLOG 3.88)

Build pack 10-13, 1.4. Slice 10b is split in three chained PRs: this one (the session module and the agent request
path), then the agent routes (`/api/v1/agents`, grants, a project's agents and its policy), then the two screens. Nothing
changes for anyone yet: tokens stay off until the owner adds a signing key (O8) and turns the `agents` flag on (O9).

- `lib/api/session.ts`: parses `Bearer cav_xxxxxxxx_<43>`, hashes it, looks it up through `agent_session` with the
  service role (the only place agents use that key), checks the `agents` flag (in production `admins` asks whether the
  owner is an admin), and signs a one-minute token for the owner with `cav_agent` (ES256 with an agent-only key, or
  HS256 with the legacy secret; both set, or a bad key, is `503 signing_misconfigured`). `node:crypto` only, no new
  dependency. The token and the signed token never reach a response, a log or an error body (a test scans every refusal).
- `lib/api/caller.ts`: one caller lookup for both route frames (`apiRoute`, `apiRequest`); a bearer header wins over a
  cookie. `agentGate` answers before any read: no grant on the project is `404`, a missing scope `403 missing_scope`,
  promote and dismiss `403 people_only` (`PERSON_ONLY`). The per-table agent rules still narrow every query after it.
- `GET /api/v1/me` for an agent: its owner, the agent and its grants (`agent_whoami`).
- `lib/api/errors.ts`: a token PostgREST refuses (`PGRST301` to `PGRST302`) is `503 signing_rejected`, so a wrong key
  fails closed and says so.
- `lib/flags.ts`: the `agents` flag (on locally and in previews, off in production; owns `/api/v1/agents`).
- `.env.example` and `tools-and-access.md` §11: the two key names and the owner's steps for O8. The test setup passes the
  local stack's development secret on as `SUPABASE_TEST_JWT_SECRET`.

Known gap: the event log's `source` reads `ui` for an agent's change (it comes from a setting nothing sets yet), though
`actor_agent` names the agent. Slice 13's MCP route is where `api` and `mcp` get set.

**Verified:** `npx tsc --noEmit` and lint clean; `npx vitest run lib/api` passes (the session module's 14 cases, the
errors and scopes cases). `tests/integration/api-agent-sessions.test.ts` (8 cases with real tokens signed by the local
stack's secret: resolve and `me`, reads only where granted, the early check's 404 and 403s, a write logged with the
agent, the meter's agent row, revoked and unknown tokens, a wrong key refused by the database) runs in CI's `database` job.
