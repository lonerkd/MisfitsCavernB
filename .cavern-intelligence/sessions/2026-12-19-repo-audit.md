# 2026-12-19 — Folder audit: unused setups out, less for every session to load

**Why.** The owner asked for every folder to be audited: remove what isn't used (Perch was the example), keep the history,
and make the working system cheaper to run, because many Claude sessions now work in parallel and each one loads the same
files at start. He also said the Copilot agent is mostly out of quota and not really used.

**What was checked.** Every top-level folder by size and use; the four files `CLAUDE.md` imports into every session
(78 kB together, about 19,600 tokens); every workflow's trigger and its recent runs; which pull request reviewers actually
post.

**What changed.**
- **Perch is gone:** `.perch/PERCH.md`, its adapter in `scripts/sync-intel.js`, its rows in `INDEX.md` and
  `tools-and-access.md` §1. `.gitignore` now ignores all of `.perch/`, so nothing a local Perch writes can be committed.
- **The issue-driven agent pipeline is gone** (none of it had run since early November): `agent-claude.yml` (the Claude
  worker on the `agent-ready` label, last run skipped 2026-11-02), `agent-autopilot.yml` (the daily Copilot handoff,
  skipped every day because it was never enabled), `agent-status.yml` (the "Agent status" issue, four runs a day),
  `scripts/agent-*.mjs`, `agent-push.sh`, `backlog-to-issues.mjs`, `check-bookkeeping.mjs` and their tests. RULES 6 no
  longer names the issue worker; `tools-and-access.md` §8 now describes the two automated pieces that stay (the nightly
  review and the PR risk labels); BACKLOG 3.34 (switch on the worker and the autopilot) is retired.
- The open "Agent status" issue (#316) is closed once this merges, so its last snapshot is not read as current.
- **Copilot's automatic code review** is a GitHub setting, not repository code. Every review it posted on the PRs checked
  (#1237, #1242, #1245, #1246) says the quota ran out, so it adds nothing; turning it off is the owner's, and
  `tools-and-access.md` §8 says so.
- **`docs/` folded into the hub's archive:** the owner's two 2026-12 design specs (`archive/design-specs/`) and the island
  reference shots (`archive/island-shots/`). `restructure-proposal.md` had already moved `docs/` into the archive once; it
  had grown back. `archive/feature_list.json` (an empty file from a setup tool) is deleted.
- **Less to load per session** (78 kB to about 50 kB, roughly 7,000 tokens fewer for every session and thread):
  - `BACKLOG.md` is one line per upgrade (number, title, size, who asked) instead of a heading plus a sentence; the full text
    was always read from `backlog-detail.md` anyway. 34 kB to 15 kB.
  - The stale-branch list moved from BACKLOG §1 into its own file, [`branches-to-delete.md`](../branches-to-delete.md).
  - `STATE.md` keeps the handoff and moves history out: the 2026-12-06 Project OS handoff, a note RULES 9 already holds, and
    the long known-issues record (the mobile audit's run-by-run history) now sit at the top of `STATE-history.md`. The
    known issues are one or two lines each, and two facts were corrected: the domain is `misfitscavern.com` (bought), and
    the nightly review's Claude step has failed every night since 2026-12-14. 25.5 kB to 18 kB.

- **Vercel's daily limit ran out again** at 09:29 UTC (100 deployments since 06:49 from about ten branches, 43 of them
  cancelled by the skip rule, which still count). With the owner's yes, `vercel.json` now sets `git.deploymentEnabled`
  to `false` for `claude/**`, `dependabot/**`, `worktree-agent-*` and `gh-readonly-queue/**`: those branches start no
  deployment, `main` deploys production, and a `preview/<name>` branch gets a preview on request. RULES 9,
  `tools-and-access.md` §7 and BACKLOG §1 say so.

**Left as is.** Session notes, plans, the bible and the ADRs are history and are not loaded at start, so they cost nothing
until read. The nightly review still fails every night; fixing it belongs to the open-gaps work. `e2e-scheduled`, the drift
check, the SBOM and the secret scan run on GitHub's free minutes for a public repository.

**Verified:** `node scripts/sync-intel.js --check`, `node scripts/check-state-facts.mjs` (only the existing warning that
newer migrations wait to be applied), `npm run typecheck`, `npm run lint` (0 errors), `npx vitest run` (735 files
passed), `npm run check-sessions` and a link check over every tracked Markdown file. No screen changes: nothing under `app/`, `components/` or `lib/` (except a test) changed.
