# 2026-12-24: .cavern-intelligence inventory (prep for a consolidation; nothing moved)

Read from `origin/main` (1408 files). **By category:** session notes 1175 (`sessions/`, one per PR, never rewritten); generated screens 95 (`bible/screens/`, `npm run bible:shots`); plans 43; brand 35; archive 19; bible chapters and inventory 15; top level 26 (rules, state, backlog, deep docs).

**Generated, and what makes them stale on a merge:**
- `bible/inventory.md`: `npm run bible`; goes stale when a route's import closure, a table, a function or a spec changes. CI runs it and `git diff --exit-code` on the file (`ci.yml`).
- `BACKLOG.md`: `npm run sync-intel` (from `backlog-detail.md`); stale when an item's heading or size changes. Also `sync-intel` writes `AGENTS.md`, `CLAUDE.md` and `.github/copilot-instructions.md` from `RULES.md`; `sync-intel --check` fails CI on drift.
- `island-coverage.md` (`npm run island:coverage`) and `parser-reference.md` (`npm run parser:reference`): tests fail when stale. `bible/screens/`: `npm run bible:shots`, by hand. `design-census.json`: generator UNVERIFIED.

**Candidates, not acted on:** the 1175 session notes (a per-quarter archive, with `sessions/README.md` as the index); `STATE.md`'s long standing-notes list overlapping `STATE-history.md`; `branches-to-delete.md` and `asks-ledger.md` (owner-facing lists beside the backlog). Any move changes links that CI checks, so it is its own PR.

Verified: `git ls-tree -r origin/main .cavern-intelligence`, `package.json` scripts and `ci.yml` read; nothing run. Docs only; no screen.
