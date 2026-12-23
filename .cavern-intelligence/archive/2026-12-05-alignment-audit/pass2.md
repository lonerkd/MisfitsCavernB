# Audit pass 2: regressions, unmerged work, doc drift
Snapshot: origin/main `ac09d3b6` (2026-12-05), read in /tmp/wt-audit. Read-only; nothing edited, committed, pushed or deleted.
Limit on everything below: both clones are SHALLOW (249 commits, back to about 2026-11-21), so `git log -S`, `--diff-filter=D` and `git cherry` only see that window, and `git merge-base` fails for the old branches.

## Bottom line
- No built feature was found lost. The docs name about 733 test files and every path they cite exists, except the items under A2. No skipped, `fails` or todo tests anywhere; every `test.skip` is conditional (stack not running, mail catcher down, time of day, portrait only).
- Real unmerged work is small and is already in open PRs: #984 (`claude/leftovers-2`, drag a pin) and #955 (`claude/projects-header`, page head). Everything else on the 20+ local and 40+ remote branches is superseded squash-merge residue.
- The main problem is doc drift, not lost code. STATE.md contradicts itself, the routing doc misses about 14 pages and 4 API routes, and one bible page still describes the removed Dive game.
- Practical trap: the main clone `/home/user/MisfitsCavernB` is checked out on `claude/stale-doc-cleanup`, 102 commits behind origin/main (HEAD 21b97737, 2026-11-29). The `@`-imported STATE/BACKLOG/RULES in that clone are the Nov 28 versions. Any session that reads them sees a handoff a week old (see C1).

## A. Regressions
### A1. Deleted files in the visible window (17), judged
| Deleted | In commit | Verdict |
|---|---|---|
| `components/studio/production/WrapView.tsx`, `WrapFromDays.tsx` | #971 wrap reports fold into daily Production reports | Intentional. No doc names them. |
| `components/studio/production/PermitsFromLocations.tsx` | #970 permits have one home, Paperwork | Intentional. No doc names it. |
| `components/characters/ArcTimeline.tsx`, `CharacterDepthPanel.tsx`, `components/editor/useEditUndo.ts` (+test), `lib/characters/depth.test.ts` | #877 | Orphans (the 2026-11-29 inventory marks CharacterDepthPanel and useEditUndo "HALF-BUILT (orphan)"). Arc UI now lives in `CharacterCardDetail.tsx` and `lib/characters/arcs.ts`. `lib/characters/depth.ts` stays but its test is gone. Small gap: an untested lib file. |
| `components/landing/ClosingCta*` | #785 | Intentional (owner wanted the closing section removed). |
| `components/community/TheCavern.tsx` | #655 one home page | Intentional. `backlog-detail.md:93` and the 2026-11-07 audit still name it. |
| `lib/os/studio-project-strip.test.ts` | #762 revert of the tab-row fold | Intentional. |
| `lib/characters/export.ts`, `lib/world/export.ts`, `lib/casting/export.ts` | #743, #721 | Moved onto the print kit. |
| `lib/scriptos/version-diff.ts` (+test) | #709 | Replaced by `versiondiff.ts`, `compare.ts`, `diff-print.ts`. `wishlist-ranking.md:146` still cites the old name (A2). |
Not checked: deletions before about Nov 21 (outside the shallow window).

### A2. Doc claims whose code is gone or renamed (all low risk)
- `lib/cavern/dive.ts`: `bible/06-lounge-and-sound.md:132` still describes "Run or Dive ... first person ... `lib/cavern/dive.ts` ... the dive has soft sounds" as live. The Dive and its Sound toggle were removed 2026-11-18 (`backlog-detail.md:87` says so). The file does not exist. Needs a doc fix, not code.
- `lib/ad/exportPdf.ts`: `plans/2026-10-27-ad-and-copy.md:70` says built (jsPDF). Gone. `components/ad/DeliverablesPanel.tsx` now prints through the print kit ("Print / PDF"). Doc stale only.
- `lib/themes.test.ts`: `design-tokens.md:213` cites it. It is now `lib/themes/themes.test.ts`.
- `lib/scriptos/version-diff.ts`: `wishlist-ranking.md:146`. Now `versiondiff.ts`.
- `lib/supabase/auth.ts`: `routing-and-surface.md:44` for `/auth`. File does not exist (auth page uses other modules).
- `plans/2026-10-10-film-graph-1-days-and-places.md:246` "Create `lib/studio/useShootDays.ts`": exists only as `lib/studio/shoot-days.ts`. `useShootDays` is referenced in `lib/island/useOnSet.ts`, `lib/studio/index.ts` and `components/film/EntityCard.tsx`, so check it is really exported. I did not.
- `lib/guides/config.test.ts`: planned in a design-only proposal (plan header "Nothing built"), so not a regression.
- Table, column and function names in backticks in the live docs: every one exists in the migrations or code (checked about 600 tokens). No dead table references.

### A3. Tests and flags
- No `it.skip`, `describe.skip`, `it.fails`, `xit`, `test.fixme` or `.todo` in `app components lib e2e tests`. `TODO` appears once, as an identifier (`ReadinessView.tsx`).
- Unconditional-looking `test.skip` calls, all justified in-line: `e2e/island-onset-clock.spec.ts:39` (midnight), `e2e/coverage.spec.ts:14` (time of day), `e2e/password-recovery.spec.ts:51` (mail catcher), `e2e/sound-phone.spec.ts:81,101` (portrait only). The coverage and onset-clock ones are time-of-day dependent and silently skip some nightly runs.
- Not checked: lint-ratchet suppressions in `eslint-suppressions.json` (a ratchet, not a regression).

### A4. Not verified
I did not run any test or build. "Exists" means the file is present in the tree, not that it passes. STATE says nightly e2e is red (#731).

## B. Unmerged work
Method: for each branch I reverse-applied each changed file's patch against main (`git apply --check -R`), looked at unique subjects, and spot-checked key files. `git cherry` is unreliable here (squash merges plus shallow history). Output saved in `/tmp/audit/branchcheck.txt`.

### B1. Open PRs (so not lost)
- `#984 claude/leftovers-2`: "drag a pin, or nudge it with the arrow keys" (boards). 1 commit, 4 files. Session note and `e2e/board-pins-access.spec.ts` change not on main. Note: main's `BoardsPanel.tsx:312` already has arrow-key handling (from #981), so expect overlap or conflict.
- `#955 claude/projects-header`: "the page opens with a head of its own" (`app/(suite)/projects/page.tsx`, `page-head.test.ts`, session note 2026-12-04). 2 commits, 5 files. Branched from `0d41007f`, so it needs a refresh.

### B2. Named branches from the task
- `origin/cavern-offline` (and the stale entry in BACKLOG §1): 293 commits visible, own work is 37 commits from 2026-07-03/04 plus one 2026-10-15 rename commit ("Cavern Offline, the open-source, local-first cut"; only README and package.json name/description changed). About 79 files, +5.5k/-2.3k lines against the July merge point (#20). That is the July codebase (ink-blue/rust palette, PDF import, Pill context, Interconnectability phases 1-6, editor refactors), long overtaken by main (the pill became the island, the parser was rebuilt). It is a fork of an old tree, not a feature to port. Owner decision only.
- `origin/claude/tool-breadth` (tip 2026-11-18): the unique tail is `c21f8204` (search and who-is-here in every Studio tab), `ce17f1bb` (read PDFs other tools produce), `60208d85` (#647 e2e stack fixture). The files `e2e/studio-find-presence.spec.ts`, `lib/scriptos/pdfLayout.ts`, `pdf-real-files.test.ts`, `PromosTab.tsx` and `ScenesTab.tsx` are on main; only later-edited hunks differ. Nothing lost; safe to delete.
- `origin/claude/world-building-wip` (2 commits, 2026-11-22, "wip ... unfinished, unverified", 9 files +811): superseded. BACKLOG 4.11 says it was finished in #718, and `e2e/world-locations.spec.ts` and `LocationsView.tsx` are on main. Safe to delete.
- `claude/notif-digest` and `claude/one-home`: no longer exist locally or on the remote (BACKLOG §1's "checked 2026-11-23" list is stale on them). `claude/one-path` is merged (#957).
- `origin/claude/sound-batch` (HEAD 2026-11-21): its minimap and arrow-key work (`ef784329`) is on main (`SceneTimeline.tsx` has `minimapSegments` and ArrowLeft/Right, `timeline.test.ts` exists) and `e2e/sound-phone.spec.ts` exists. The branch's "held, not merged" wip note (`sessions/2026-11-21-sound-timeline-wip.md`) is not on main. Its open product question is not in the docs: the Sound page shows only "Connect Spotify" until a token exists, though the scene timeline needs no Spotify. Check that this reached BACKLOG; I did not.
- `origin/claude/mobile-audit-call`, `backlog-index`, `rules-merge`, `governance-budget`: old ancestry (350+ "unique" commits are only shallow-history artefacts). Tips are merged work or a docs commit. `governance-budget`'s one idea was deliberately not ported (BACKLOG §1). Dead.
- Stash: `git stash list` in /home/user/MisfitsCavernB is empty. (BACKLOG §1's Windows-machine stashes cannot be seen from here.)

### B3. Other branches, all superseded (content on main)
Local: `batch-nov27`, `finishing-path-fixes`, `finishing-path`, `deep-brain`, `characters-cards-arcs`, `film-graph-casting-people`, `overlaps`, `pool-nov27-batch2`, `brain-read-review`, `hub-now`, `hub-design-unify`, `one-path`, `scriptos-open-and-undo`, `studio-undo-{drafts,last,media,rest}`, `ui-lag-sweep`, `stale-doc-cleanup`, `state-*-applied`, `audit-alignment` (0 ahead), and the six `worktree-agent-*` (each 1 commit, an earlier draft of casting photos, character cards, finishing path, mood boards, graph casting or deep brain; all shipped under other squash commits).
Remote, same: `d1-breakdown-*` (#946), `d2-brain-*` (#948, #950), `d3-stripboard-proposal` (#937), `d4-weight-consumers-v*` (#982), `d5-dispersal-harness`, `dc-slice1-tint-bug` (#938), `wf1-guidance-*` (#947), `hub-logic-fixes`, `hub-island-room`, `island-scroll-split`, `split-resize-crash`, `editor-scroll-line`, `readiness-compact-rows`, `cavern-game-clean-screen` (main has the newer deaths and burst version from #831, so the branch would regress it), `sw-auth-cache` (#784), `e2e-a11y-tabs`, `sweep-state-sync-*`, `practical-mayer-1fge74` (reverts of #749, which main also reverted in #762). Their unique commits are merge commits or "docs(bible): regenerate inventory".
Two small leftovers worth knowing: `claude/batch-nov27` carried edits to the merged migration `20261127000300` (leading-key indexes, `created_by` check). Main already has both in that file (lines 46-56). Note this edits an already-applied migration; check production matches, since the drift run is green.

## C. Doc drift (quotes)
C1. STATE.md contradicts itself (origin/main version).
- Line 7: "Handoff, end of the 2026-12-04 hourly sweep (HEAD `0165926`)". Main is `ac09d3b6`, 2026-12-05, and item 2 carries updates dated 2026-12-05.
- Item 1 says "Open queue now ELEVEN (#920, #925 ... #936)". The API shows only 2 open PRs (#984, #955).
- Item 2: "Production and staging match `main` through `20261205000300` ... drift dispatch run 47492578959 green." Known issues: "*Production schema drift* is **RED** - push run 47278145665 on `79241c5` (Dec 4 06:01 UTC)". The red entry is older than the green and was not cleared.
- Item 1: "Nothing is half-started locally. The local branches ... `worktree-agent-*` ones are superseded ... Do not resurrect them" and "The remote leftovers ... are dead". The repo has about 25 local and 40 remote branches, among them the Dec 4-5 ones above. Not a contradiction, but the list of dead branches is incomplete.
- Item 1 says "Owner calls waiting: ... the `internal.cast_list_backup` drop about 2026-12-17". Still pending (today 2026-12-05).
C2. RULES.md vs STATE/tools-and-access on required checks.
- RULES.md:132 "green CI before merge (`checks`, `database`, the Vercel preview; `e2e-local` runs nightly via `e2e-scheduled.yml`)".
- STATE.md item 5 and tools-and-access:321: the `main-2` ruleset requires "`conventional`, `checks`, `database` and `gate`"; the Vercel preview "is not required". RULES omits `conventional` and `gate`, and names the preview as a gate. `e2e-local` is a real job name in `e2e-scheduled.yml:20`, so that part is fine.
C3. routing-and-surface.md is incomplete against `app/`.
- Page routes in code but absent from §2: `/admin/brief-questions`, `/admin/channel-presets`, `/admin/crafts`, `/admin/formats`, `/admin/reports`, `/auth/reset`, `/b/[token]`, `/community`, `/portfolios`, `/projects/[id]/world`, `/sign/[token]`, `/u/[handle]`. (`/admin/hub`, `/admin/support`, `/hub/help` appear only in passing.) The doc table lists 44 routes, the code has 55 pages.
- §3 "API routes" lists 4 plus `/m/[id]`. The code also has `/api/references/films`, `/api/push/dispatch`, `/api/time`, `/api/calendar/[token]`. (`/m/[id]` is under `app/(suite)/m`, not `app/api`.)
- `/s/[token]` row: "(no control in the app sets `shared` yet)". I found no `shared` writer outside `lib/studio/api.ts` and `MediaDetail.tsx` (those refer to media), so it is likely still true, but I did not trace it.
- `/auth` row cites `lib/supabase/auth.ts`, which does not exist.
C4. tools-and-access.md §2 vs the repo. "Configured team-wide and auto-approved via `enableAllProjectMcpServers` in `.claude/settings.json`. All five connect at session start." CLAUDE.md says settings.json holds "MCP servers". `.claude/settings.json` has only `enableAllProjectMcpServers`, `env`, `hooks` and `permissions`. No `.mcp.json` is committed, so the server definitions are not in the repo. Separately, `.perch/mcp.json` IS tracked (`git ls-files .perch`) although `.gitignore:42` lists it; it holds a Windows path (`C:\Users\kings\...`) and placeholder `REPLACE...` CourtListener keys (scrubbed in #780). Not a secret leak, but the ignore rule did not work.
C5. bible/06-lounge-and-sound.md:132 vs `backlog-detail.md:87`: the bible says the cavern's second view "is first person (a grey blob falling down a shaft ... `lib/cavern/dive.ts`)"; the backlog says "the first-person **Dive and its Sound toggle are removed**". See A2.
C6. design-tokens.md:213, wishlist-ranking.md:146 and plans/2026-10-27-ad-and-copy.md:70 cite renamed or removed files (A2).
C7. Checked and consistent: Next 16 / React 19 (RULES, README, package.json); the e2e cron (03:47 UTC) and its 5 shards; the nightly-review cron (07:37); the drift cron; the 3 skills in `.claude/skills/` vs CLAUDE.md and STATE; `npm run check-facts` ("The docs match the repository: migrations, workflows and audit routes"); 186 migration files with the latest `20261205000300` matching STATE item 2; `.perch/PERCH.md` exists; `sync-manifest.json` is correctly absent.
C8. Not checked: database-and-security.md §2.D definer allowlist against the live function list; counts like "11 anon + 39 signed-in" SECURITY DEFINER RPCs in STATE Known issues versus the current migrations (`film-graph-spec.md:19` still says "63 tables", a 2026-10 figure).

## Suggested re-integration
1. Land #955 and #984 (refresh each once). Check #984 against `BoardsPanel.tsx:312`.
2. Fix the doc drift in one docs PR: STATE (handoff header, queue count, drift status, branch list), RULES:132 check names, routing-and-surface (12 pages, 4 API routes, `/auth` row), bible 06 (remove the Dive), the three stale file citations, and the `.perch/mcp.json` ignore.
3. Owner housekeeping: delete the remote branches listed in B2 and B3 (only the owner can). `cavern-offline` stays the owner's call.
4. Optional: add a test for `lib/characters/depth.ts`; check the Sound page's "Connect Spotify" gate is in the backlog.
