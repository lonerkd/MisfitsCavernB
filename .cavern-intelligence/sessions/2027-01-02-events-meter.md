# 2027-01-02 — the events route takes from the meter (3.88)

`GET /api/v1/projects/{pid}/events` was the one read in the product API that took nothing from the per-caller meter (the line "not metered until slice 2b" stayed after slice 2b shipped). `listEvents` now takes one call (`METER['events.list']`, already in `lib/api/limits.ts`) once the scope, project id and query are checked and before anything is read, the way `provenance.get` and `intake.list` do. The MCP tool `cavern_changes_since` is marked `metered: true` so `callTool` does not charge it a second time (it would otherwise take once up front and once in the handler). A malformed request spends nothing. The Changes page does not go through this handler, so people looking at the page spend nothing.

No migration: the endpoint's key was already in the meter's table of costs.

Tests: `tests/integration/api-events.test.ts` "the meter" (a read takes one call, two reads two, a refused cursor none; fails without the change), plus `mcp.test.ts` "reading the log costs the agent exactly one call" (one call, a malformed read none; it fails with `2` when `metered: true` is taken off the tool, the double charge). `api-core-reads.test.ts` still passes.

Verified: `npx vitest run -c vitest.integration.config.ts tests/integration/api-events.test.ts tests/integration/mcp.test.ts tests/integration/api-core-reads.test.ts` 33 passed on the local stack; the new case fails with the handler and tool changes stashed; `tsc --noEmit` and lint clean; the whole unit suite runs in the pre-push hook; `npm run build` not run (no page or route shape changed). Nothing on screen changes.
