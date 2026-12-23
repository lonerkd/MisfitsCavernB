# 2026-12-05: alignment audit (logs against code, regressions, migration history)

The owner asked for the sessions, archives and notes to be matched against the code, so what was never logged is logged, what regressed is found, and the record stays consistent. Two read-only agents read every session note since 2026-11-01 (576), all 186 migrations, 55 pages, the API routes, 183 e2e specs, the plans and the bible, and every branch; the lead checked what mattered against the code.

**Result: no built feature was found lost, and no note claims something the code lacks.** The drift is in the standing docs.

**Fixed in this PR:** STATE.md's handoff (it still said "eleven open PRs, HEAD `0165926`"; drift "RED"; nightly review "DOWN"), now short and current; backlog items that still listed built work as open (money slices 2 and 4 in 4.6 and 3.56, review mode, Highland import, Keep offline, the Jobs J2, admin A0 and brain B0–B3 bullets of 3.58, the casting photos line in 4.15, the `?scene=` claim, "slice 1 next" in 3.57); the second `3.57` (owner alerts) renumbered 3.62; `routing-and-surface.md` (12 pages and 4 API routes were missing, `/auth` cited a file that does not exist); the bible's removed first-person Dive; RULES.md's required-check names; four stale file citations; three session notes given a "since" line.

**Migration history (production and staging, 2026-12-05):** `20261203000100`, `…200`, `…300` and `20261204000100` were in the schema of both projects but not in either history table; the rows were added (history only, no schema change), after checking each object (the `daily` rate type, the money columns, `brain_decisions` and its policies, `admin_list_users.is_sample`). Drift check green.

**One policy change that no note records:** `20261027214814_activity_feed_shaper_audience.sql` makes the `activity view` policy on `activity_feed` keep paperwork activity visible only to people who can shape the project (an audit finding, not a note). It is covered by `database-and-security.md` by object name.

**Found, not done (owner or a later session):**
- `.perch/mcp.json` is tracked although `.gitignore` lists it; it holds a Windows path and placeholder keys, not secrets. Remove it from the index with `git rm --cached`.
- Remote branches that are superseded and can be deleted by the owner: `claude/tool-breadth`, `claude/world-building-wip`, `claude/sound-batch`, `claude/mobile-audit-call`, `claude/backlog-index`, `claude/rules-merge`, `claude/governance-budget`, and the merged `d1`–`d5`, `wf1`, `hub-*` branches. `cavern-offline` is a July fork of an old tree: the owner's call. The Sound page's "Connect Spotify" gate (the scene timeline needs no Spotify) is the open question from `sound-batch`; not confirmed in the backlog.
- `lib/characters/depth.ts` lost its test when #877 removed the orphan panel.
- `e2e/call-sheet-safety.spec.ts` and a few specs are named in no doc; `/sign/[token]` is now in `routing-and-surface.md` but not yet in `bible/08-public.md`.
- Several `test.skip` calls depend on the time of day (`island-onset-clock`, `coverage`) and silently skip some nightly runs.
- BACKLOG items 3.1, 3.13–3.16, 3.18, 3.20–3.28, 3.33–3.52 and others were not compared with the code in this pass.

**Verified:** `node scripts/check-state-facts.mjs`, `npm run sync-intel`, `npm run bible`; docs only, nothing to look at in a browser.
