# A request budget for GET /api/v1/projects/[pid] (pack 53 slice 2)

**Measured first** (local stack, the handler with a counting fetch, 2027-01-02): the project summary made **4 calls for the owner and 5 for crew, one after another** (projects, project_crew for crew, project_formats, rpc project_state, rpc project_event_access), 89 ms for crew. The brief's "about 10" was not true of the handler; the route's own auth is on top of this and is not counted here.

**Changed** (`lib/api/handlers/projects.ts`, no migration, same data for the same people): the formats table is kept for a minute per server (`loadFormats`, a failed read is never kept, `resetFormatsCache` for tests), and the formats read and the two rpcs run together. Warm: **owner 3 calls, crew 4** (under 5).

**Pinned** by `tests/integration/api-request-budget.test.ts` (owner at most 3, crew at most 4, an outsider still gets `not_found`). The named `scripts/perf-budget.mjs`, `tests/perf-budget.spec.ts` and `tests/scale.spec.ts` do not exist; the bundle budget lives in `scripts/bundle-budget.mjs` and `performance-budget.json` (slice 4).

**Left:** the crew path could drop its `project_crew` read by joining it into `openProject` (one query for both roles); it touches every handler that opens a project, so it is its own change.
