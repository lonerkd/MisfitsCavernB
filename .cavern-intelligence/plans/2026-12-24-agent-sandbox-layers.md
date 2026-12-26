# The layered agent sandbox: a design (BACKLOG 3.88)

> **Superseded (2026-12-26):** direction, status and order now live in [CANON.md](../CANON.md) §1.17, §5 and §7 (contradiction C11: build detail is in the build packs). This file is kept as the record; where it disagrees with the canon, the canon wins.

**Status: a design, nothing built, no code, no migration.** Every "today" line below was read from the repository on 2026-12-24 (`main`); every "target" line is a proposal for the owner. Owner of this slice: the lane that wrote it (2026-12-24).

**Boundaries (dedupe).** This is the *platform under the agents*: one canonical fact store, one API, scoped agent access, a sandbox sync protocol, an event log, inference routing. It does **not** design (a) per-project overrides of the Cavern Intelligence docs (rules, state, backlog files) and (b) the Studio's Docker-outside-of-Docker (DOOD) runner. Neither is written in the repository yet (a search of `.cavern-intelligence` on 2026-12-24 found no plan for either); if they land, this document points at them and does not restate them. Related and kept: the shared core (3.79, records linking to real things), the brain (3.21, `lib/brain`), the creative core (3.80), intake (3.87).

## 1. The layers (target)

1. **Canonical store.** Postgres is the one source of truth: the project graph (scenes, characters, places, shoot days, items, links: the film graph and the shared core's link rows) plus *facts*: small, typed, sourced claims about a project ("scene 12 is INT/NIGHT", "the lead is NORA JAY") with who or what asserted them and when. Facts are derived or asserted; the graph's rows remain the data. Every row keeps its RLS; nothing here widens it.
2. **API + MCP.** One server-side API owns reads and writes of project slices; an MCP server is a thin projection of the same API (same checks, same errors), not a second path. A *slice* is a named, bounded read or write: `project.summary`, `script.scenes(range)`, `breakdown.elements(scene)`, `schedule.day(n)`, each with a size cap and a schema. No "run SQL".
3. **Agent identity, permissions, audit.** An agent is a principal of its own (not a person's session): an owner person, a project, a list of slices it may read or write, an expiry. Every call carries that identity and writes an audit row (who, what slice, which rows, before/after hash, outcome). A person can list and revoke their agents.
4. **Sandbox sync.** An agent works on a *checkout*: a versioned snapshot of the slices it was granted, in its own sandbox. It edits locally, then submits a *diff* (changed rows by id with their base versions). The server applies it only if each row's base version still matches; otherwise it returns a *conflict* (never a silent overwrite) naming rows and both versions. A successful apply returns a *receipt* (applied rows, new versions, event ids). Merge is by row and field, not by text, except scripts, which go through the co-writing document (ADR 0008), never around it.
5. **Event log.** An append-only log of everything that changes a project (from people, agents or jobs), with a monotonic cursor. Agents, the UI's realtime, notifications and the audit view all read it. It does not replace Realtime channels (private, topic rules, `database-and-security.md` §2.E); it feeds them.
6. **Inference routing.** One place decides which model runs which job (cost, size, privacy: a project may forbid an outside model), meters it against a per-project budget, and records it in the event log. Agents and in-app helpers call it; nothing calls a model provider directly.
7. **The human UI is one API client.** The suite's screens read and write through the same API, with the person's own identity. The end state is no screen talking to tables directly.

## 2. Gap analysis against the suite today

| Target | Today (read from `main`) | Gap |
|---|---|---|
| UI goes through the API | Screens call Supabase directly: about 497 `supabase.from(` calls in `components/`, `app/` and `lib/` (counted 2026-12-24); `app/api/` holds only side routes (calendar, discord, google, links, music, places, push, references, time, csp-report) | There is no project API. Moving every call is the largest cost, so layer 7 comes last and per slice |
| Per-agent identity | Access is a signed-in person under RLS (`internal.can_access_project` and kin); the brain and the companion run as the person | No agent principal, no scoped grant, no revoke list. RLS keys on `auth.uid()` only |
| Audit | Some audit tables and activity feeds exist per feature; no single "who changed this row" log across the graph | No uniform audit, no before/after hashes |
| Facts | Derived values live in code (`lib/brain`, the parser) and in rows; none carries a source or an assertion time | No fact store; provenance is implicit |
| Sync / conflicts | Co-writing is designed (ADR 0008, BACKLOG 3.33) and offline queues exist for some tools; **designed, not proven**: no multi-writer conflict protocol over graph rows | A checkout/diff/receipt protocol does not exist; row versions (`updated_at` triggers exist) are not a base-version check |
| Local client | The app is a web app and an installable PWA; there is no CLI or desktop client and no way to check a project out | A sandbox needs a local client or a hosted runner; neither exists |
| Event log | Realtime channels and per-feature feeds; no ordered, replayable log | No cursor, no replay |
| Inference routing | Model calls are made where each feature needs them (the companion, parsing aids), with no shared budget or privacy switch | No router, no metering |
| MCP | The repository uses MCP servers for its own tooling (`.claude/settings.json`); the product exposes none | No product MCP |

## 3. Phased build order, with gates

Each phase is one or more PRs; a phase starts only when the gate before it is met. Migrations ride solo (RULES 9) and are applied by hand after merge.

- **Phase 0, decisions (no code).** The owner answers section 5. *Gate:* answers recorded in `STATE.md`.
- **Phase 1, the event log and audit (read-only to start).** One `project_events` table (append-only, RLS = `can_access_project`), written by triggers on the graph's core tables; an audit view for the project owner. *Gate:* persona tests (Sam sees, Jordan scoped, Riley nothing); the log's cost on a 5,000-row project measured; drift check green.
- **Phase 2, the project API, read slices, one consumer.** Three read slices behind route handlers with caps and schemas, consumed first by one existing screen (chosen with the owner). *Gate:* the screen works through the API only; a spec; response size and latency measured against the direct call it replaced.
- **Phase 3, agent principals and grants.** Agent identity table, grants per slice, expiry and revoke UI; every call audited. *Gate:* an outsider's agent gets nothing; a revoked agent is refused on its next call; security review (RULES 11, an independent reviewer).
- **Phase 4, write slices with base versions.** Diff submit, conflict result, receipt, on two slices only. *Gate:* a two-writer test (person and agent on the same row) that returns a conflict, never overwrites; scripts excluded until the co-writing path is proven.
- **Phase 5, MCP projection and the sandbox client.** An MCP server over phases 2 to 4 and the checkout/diff/receipt client (form per decision 3). *Gate:* an agent completes a real edit end to end on a staging project; the audit shows it.
- **Phase 6, inference routing and budgets.** *Gate:* a project can forbid outside models and the router honours it in a test.
- **Phase 7, the UI moves behind the API, slice by slice.** *Gate per slice:* the screen's direct table calls are gone and a lint rule keeps them gone.

## 4. Risks named, not hidden

Two sources of truth if a screen keeps writing directly while agents write through the API (hence phase 7's lint rule, and RLS as the floor for both). Fact provenance can grow without bound (retention is a decision). Agent grants are an access change: every phase touching them is risk/high and needs the review. Free-tier budgets (RULES 9): an event log writes on every change, so its row size and retention are measured before it ships.

## 5. Owner decisions needed

1. **Where facts live:** a typed `facts` table beside the graph (proposed), or only provenance columns on existing rows?
2. **Who may own an agent:** any project member, or only the project owner?
3. **The sandbox form:** a local CLI the person installs, a hosted runner (overlaps the Studio's DOOD work; owner to say which lane owns it), or both.
4. **Script edits by agents:** allowed through the co-writing document only (proposed), or forbidden at first?
5. **Event log retention** and whether a project owner may export it.
6. **Model privacy:** may a project forbid all outside models, and is that the default for a shared project?
7. **First consumer** for phase 2 (proposed: a read-only screen such as the project summary).
8. **Cost ceiling** for inference per project per month (needs the owner's keys and budget).

*This document claims nothing as shipped.*
