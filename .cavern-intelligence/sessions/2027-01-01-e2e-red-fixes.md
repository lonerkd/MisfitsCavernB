# 2027-01-01: e2e-red fixes from the full run on main (agents, help, phone landscape) + apiRoute params bug

The scheduled full suite had not fired, so a manual full dispatch on `main` (run 53095073470) was made. Shards 1, 2 and 4 were green; shard 3 failed on `agents.spec.ts` (setup) and `help-page.spec.ts` (phone), shard 5 on `phone-landscape-tool.spec.ts` (Budget vs spend).

**Root causes and fixes**

- `e2e/agents.spec.ts` setup inserted `project_crew.role = 'crew'`; the check constraint allows only `lead`, `contributor`, `viewer` (the spec had never reached its assertions because beforeAll failed). Changed to `contributor`. Then the token read failed strict mode: `dialog.getByLabel('Token')` also matches the close button ("Close Your agent’s token"); now `{ exact: true }`. With those fixed the spec reached `AgentProjects`, which exposed a **real app bug**: `myProjects()` calls `GET /api/v1/projects?limit=200` and got 500. Cause: `lib/api/route.ts` read `const path = await route.params; ... (path as Params).pid`, but Next passes no `params` for a collection route (`/api/v1/projects`, `/api/v1/me`), so `path` was undefined and `.pid` threw. Fixed: `const path = ((await route?.params) ?? {}) as P;`. New unit test `lib/api/route.test.ts` (collection route gets `{}` and agentGate pid null; dynamic route passes params through).
- `e2e/help-page.spec.ts` phone failed with `page.goto: net::ERR_ABORTED` at `/` (failed on retry in CI, passed locally on both viewports). The old-link redirects were asserted by URL only and could still be settling when the next `page.goto('/')` ran. The spec now waits for the visible case row / heading after each `/hub/help…` redirect before navigating home.
- `e2e/phone-landscape-tool.spec.ts` measured the heading named `Budget vs spend`, which is the inner H3 section at y=328 (below the 290 threshold and under the island dock); the Money view's page heading is `Money` (H2 at y=211, `lib/os/progress.ts` label), and `Budget vs spend` is one of its sections. The spec's title list now uses the page's actual heading (`Money`, `Insurance claims`), so it measures the tool heading as intended.
- `agents.spec.ts` also had an invalid role rather than a semantic failure: the test only needs Jordan on the project as a confirmed member (contributor keeps the default crew role semantics).

**Verified**

- `npx vitest run lib/api/route.test.ts` (2 passed).
- `npm run build` with local Supabase env; server restarted on :3001; debug check showed `GET /api/v1/projects?limit=200` → 200 with the owner project and the "Add a project" picker rendered.
- `npx playwright test e2e/agents.spec.ts e2e/help-page.spec.ts e2e/phone-landscape-tool.spec.ts` with `E2E_LOCAL_STACK=1 E2E_LIVE_AUTH=1 PLAYWRIGHT_BASE_URL=http://localhost:3001`: **6 passed** (agents 3, help 2, phone landscape 1).
- `npx eslint` on changed files and `npm run typecheck`.
- After merge: dispatch the full suite on `main` again; a green run closes `e2e-red` #1884 through `e2e-report.mjs resolve`.

Remaining from the full run: shard 3 `help-page` was also reported as a flake locally (passed desktop+phone); wait for the next full run to confirm. Other available findings (tapeCounts rename, EditorPackagePanel log-before-notify, EditorialView N ack calls) are not touched here.
