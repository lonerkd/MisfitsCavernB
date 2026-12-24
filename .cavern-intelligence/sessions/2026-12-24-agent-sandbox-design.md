# 2026-12-24: the layered agent sandbox, a design (BACKLOG 3.88)

Docs only: `plans/2026-12-24-agent-sandbox-layers.md` and backlog item 3.88. Seven layers (canonical store, API plus MCP, agent identity and audit, sandbox sync with conflicts and receipts, event log, inference routing, the UI as one API client), a gap analysis (about 497 direct `supabase.from(` calls; RLS on people only; no local client; sync designed, not proven), eight phases with gates and eight owner decisions. Per-project overrides and the Studio's DOOD are named as out of scope; neither had a plan in the repository on 2026-12-24.

Nothing was built or applied, and no code, migration or auth setting changed. The `from(` count is a grep, not an audit.

Verified: read `main`'s `app/api`, plans and backlog to ground the "today" column; ran `sync-intel`. No screen is new.
