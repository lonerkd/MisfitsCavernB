# The Cavern — State History

> Direction, rulings and the build queue: [CANON.md](CANON.md). This file is the reference for how its system works.

Archive of past sessions, moved out of STATE.md to keep session context small. Read on demand.

## 2026-12-24: handoffs of 2026-12-16 to 12-23, moved out of STATE.md

000. **Handoff, 2026-12-23 (main `f54e605d`, #1394).** Merged since #1381: everything up to #1401 that was opened by the parallel lanes, including #1393, #1394, #1397, #1400 and #1401. Only the draft #1216 (owner) was open when this was written. Recorded reviews: #1384 (the authoring session's own), #1386, #1396 and #1400 (independent). Left from those: a push send deadline, route tests for the Discord refusals if #1396 did not cover them, and `lib/audit/export.ts` missing a dash followed by a line break. `supabase/migrations/20261221120000_call_sheet_reminder_dates.sql` and `20261222120000_report_script_review_links.sql` are on `main` and **neither production nor staging has them** (migration history read 2026-12-23; both end at `20261220140000`). Apply from the files, production then staging, then dispatch the drift check.

00. **Handoff, 2026-12-21 (main `781bc97`, #1334).** Every pull request of the Dec 19 to 21 threads is merged except **#1216** (CI applying migrations to production on merge: a draft that waits on the owner's yes and the database secrets). **The full browser tier is green on `8a850ce`** (run 50638678665: 375 passed, 5 flaky, 8 skipped, 0 failed), so `e2e-red` is closed; the named flakes are in `sessions/2026-12-20-e2e-full-tier-green-1091-proof.md`. The breakdown spec's stripboard drag no longer flakes on a cold server (#1334).
    **Migrations:** production and staging both have every file on `main` through `20261220140000` (the admin member overview and platform usage were applied 2026-12-20/21, history re-keyed to the file versions). The drift check cannot run: `PRODUCTION_DB_PASSWORD` is not set (owner).
    **Creative core C is on `main`** (#1275: Music, Book and Design packs, YouTube and Blog kinds); there are no patches left to apply. The Studio's eight shared blocks (`components/studio/blocks.tsx`, plus `ToolHeader` and `EmptyState`) exist; Money, the Breakdown (totals, category rows, drawer) and the call sheets panel use them. OnSetView, StripboardView and the Breakdown's scene and day sheets were looked at and left alone: their markup is the tool's own look, and the blocks do not fit without changing it (`sessions/2026-12-21-breakdown-spec-stripboard-drag.md`).
    **Branches to delete (owner only):** the list in `branches-to-delete.md`. **Not checked on a real screen:** the editor on an iPhone, the House music with Spotify Premium, Studio Home (owner).

0. **Handoff, 2026-12-19 (main `965bb02`, #1231).** The owner asked for a much stronger core before the design waves and an AI layer (3.79). Step one, records linking places, people, shoot days, vendors and budget lines (#1231), is merged and applied to production and staging. The owner asked on 2026-12-19 for changes to go live without waiting on his review; he checks the live site himself. Item 1 below is still true otherwise.
1. **Handoff, 2026-12-16 (main `dd154e4`, #1229).** Everything merged is on `main`; each PR has its note in `sessions/` and `git log` is the full list. Dec 14–15 added the updated_at triggers and the drift reconciliation (#1215), self-tape requests by character id (#1228, applied), the island's held-zone loop fix (#1225) and four e2e specs brought back in line with the UI (#1226). **Main CI went red on 2026-12-16 at `dd154e4`, a docs-only merge:** `/portfolio/manage` measured 378.1 kB against a 378 budget while the same code measured 378.0 on `bcef90a`, so the page-weight numbers drift between builds of identical code; #1230 gives 13 routes 3 kB of headroom. **Nightly e2e run 49677660981 (`a3676bc`): 71 failed, 2 flaky.** The largest single cause is the editor's Tools rail, which became a `TabStrip` (role `tab`) in #1117 while ten specs still click a `button` named Script (24 timed-out waits); the fix is on branch `claude/e2e-editor-script-tab`, not yet a PR, because it has not been run against a local stack (the Default environment cannot pull the images, see 1a). The other failures are unexamined. **Open PRs:** #1230 (size headroom), #1223 (the nightly review prints why its Claude step failed), #1216 (waits on the owner's database secrets), #1218–#1220 (dependabot), #1181, #1171, #1168, #1160, #1159. **Open issues (these come before the backlog, RULES):** #1091 `e2e-red` (since Dec 10), #1207 the nightly review. **Migrations:** production and staging matched `main` through `20261215130000` that day; see item 2 for now. The previous handoff text (Dec 14) moved to [STATE-history.md](STATE-history.md).

## 2026-12-19 — moved out of STATE.md to cut what every session loads

The Project OS handoff of 2026-12-06, the old budget note (RULES 9 holds it) and the full known-issues record, as they stood.

1a. **Project OS handoff, 2026-12-06 (nothing in flight; plan: [plans/2026-12-05-project-os.md](plans/2026-12-05-project-os.md), ledger: [asks-ledger.md](asks-ledger.md)).** Done and merged: slice 1 (one fact read, `project_state`), slice 2 (rule engine, rules as data, Admin › Path, "Why this?"), slice 3 steps 1-5 (answers in rules, ask in place with Undo, "About this project", answers in signals, Schedule ask), slice 4 step 1 (`lib/os/stages.ts`: a project skips or renames its own phases, `settings.stages`), and film launch gaps festival fee and days left, financing / insurance / distribution lists (`lib/projects/deals.ts`, owner only), cash flow by shoot day, deliverable spec checks (`lib/os/deliverable-specs.ts`). **Built since (2026-12-06, #1013):** the ask in place also appears in Cast and the Lounge; festival submissions keep a link and the fee total can become a "Festival fees" budget line; a signed distributor carries a delivery schedule; On set shows the shoot day's path (`lib/studio/day-path.ts`); Studio lists open offline from a per-account saved copy with a banner (`lib/studio/live-cache.ts`). **Open, each for a fresh thread:** (a) ~~slice 3 leftover~~ built 2026-12-06: a milestone has an "applies when" condition and the festival milestone reads the brief's goal (`sessions/2026-12-06-milestone-applies-when.md`; Admin › Path edits it); (b) slice 4 rest: **packs compose and the pack editor are built (#1012, `lib/os/packs.ts`, Admin › Formats edit); the database enforcing companions' approval gates is now the migration `20261206000300_companion_approval_gates.sql` (persona test in `approval-gates.test.ts`), applied (see item 2); (c) slice 5 rest (first step built, #1014: `project_items`, `lib/os/kinds.ts`, the Things panel): declared fields for the owner's own kinds, kinds as data in `project_formats`, item counts in `project_state` and the brain, a game pack; (d) slice 6 rest (first step built, #1014: `lib/os/intake.ts` proposes a script's speakers as guests or interviews): ~~treatments and outlines into the graph~~ (every pack's script has a reader, checked 2026-12-07), segment minutes are on the scene card; (e) film launch gaps in [plans/2026-12-05-film-launch-checklist.md](plans/2026-12-05-film-launch-checklist.md): loudness / frame rate / codec probing of deliverables, queued writes offline beyond On set, ~~the Guide's `crew-call`, `crew-hours` and `backup` steps reading the day's data~~ (built 2026-12-19, `lib/guides/shoot-day-facts.ts`), phone passes, a practitioner run. **A cloud container can run a migration's procedure and the e2e specs when its environment allows `pkg-containers.githubusercontent.com`** (2026-12-15: `SUPABASE_INTERNAL_IMAGE_REGISTRY=ghcr.io npm run db:start`, see the `run-misfits-cavern` skill); in the Default environment the images cannot be pulled, so a migration PR needs a personal environment with that host, or the owner. Habits that cost time: build the app with the local stack's env exported before an e2e run (else sign-in hangs); keep to 3 open PRs and refresh each at merge; a PR touching `lib/supabase/*` is rated high and needs `node scripts/claude-review.mjs --pr N --post approved --summary "..."` for its exact head.

2b. **The budget** is RULES 9 — the push discipline lives there now (batch into one PR; one push to open, one refresh at merge time; 2–3 PRs open; migrations/auth/risk-high ride solo). The cap was hit 2026-11-15 and 2026-11-26, both times by many parallel PRs pushed repeatedly.

### Known issues, as of 2026-12-16

- Leaked-password protection is off (owner toggle; security advisor WARN).
- *Production schema drift*: green on 2026-12-14 (dispatch run 49365054166) after the reconciliation above. A push-triggered run on a migration merge still fails until the file is applied by hand; apply, then dispatch. It logs in with a read-only catalog role (`tools-and-access.md` §7).
- *Nightly e2e* is **red**: issue #1091 (`e2e-red`, failing since Dec 10, part 5 lists admin-actions, board-slideshow, call-sheet-safety, continuity, crew-records, editor-caret, editor-keyboard-reorder, editor-safety-net) and #1099 (`smoke-red`, since Dec 11: portfolio-page not-found, studio-journey share link, editor-project-script, island Caps Lock, shortcut-search). Not reproduced yet; a cloud container cannot run e2e (no local Supabase images).
- *Nightly review*: issue #1107 is the current review thread.
- Main-CI `database` job flakes on `supabase db start` failing to bind host
  port 54322 ('address already in use') — 5th occurrence on #879's first
  head `3733feb` (run 47054393078, job 144074114561, Dec 3 07:01 UTC; the
  `checks` job passed on the same head). Previous: 4th on #835's head
  `4398bc4e` (run 46178371907, job 141082165217, 12:55 CST Nov 28),
  `3476f6ec` (run 46139639040), `859eb7a8` and `815dbd82`.
  Runner-environment flake, not a code failure — re-run the job from the
  GitHub UI (the sweep token has no Actions write). The 5th occurrence is
  superseded: dependabot updated #879 to head `430ded4`, whose CI run
  47056611690 is green including `database`. The flake remains a recurring
  runner-environment signature (5 occurrences), no code fix.
- Mobile audit (phone layout vs baseline) is **green on main's content** —
  thirty-eight PR heads failed since #788, but #825's heads passed (runs
  46075919435 on `babff8c`, 46077547104 on `fd9c33f`) and that content is now
  on main via the merge; the red persists only on #827's stale-based head
  (see below). (#788, #785, #790 twice, #791, #792 twice,
  #793, #795, #794, #796, #797 twice, #799, #802, #800, #803 three
  times, #804 twice, #805 twice, #806, #807 twice, #808, #809 twice,
  #810, #811, #812, #813; latest completed runs 45948083333 on #813's
  head `55a63a9`, 45947788730 on #811's head `c79de66`, 45947712453 on
  #812's head `5c73ae3`, 46020833800 on #816's head `f300bdd` and
  46022627437 on #816's head `b2f50a6` (09:11–09:18 CST Nov 27) and 46073133663 on #816's rebased head `38d787a9` (15:53–16:00 CST Nov 27, same 9-violation signature): portrait /hub, /today, /auth underBar 2 on
  #816's head, plus /settings small 3 (allowed 1) both orientations and landscape /, /hub, /today, /auth underBar 2 — the new
  film-grain sliders, now merged onto main; **#811's head clears the
  portrait set (/hub, /today, /auth all underBar 0)** — the first head
  since #788 to do so, so the hub-logic fixes moved the portrait counts;
  the landscape set moves between runs, the red does not). **The #811 portrait clearing did not survive the pool** — #816's head flags /hub, /today, /auth at underBar 2 again, so the clearing is not on the pooled head. **One green run
  broke the streak: #802's audit on its merged head `3968294` completed
  success (run 45942483739)** — the first green since the streak began —
  then #803/#804/#805/#806/#807/#808/#809/#810/#811/#812/#813 heads went
  red again, so the audit itself looks flaky as well as the code. **The
  streak broke again: #825's final head `fd9c33f` PASSED (run 46077547104,
  22:35–22:42 CST Nov 27) — 'The phone audit holds against the baseline (7
  view(s) are better)'; /hub, /today, /auth underBar 0 and /settings small 0
  in both orientations (its earlier head `babff8c` passed too, run
  46075919435; the intermediate head `54db052c` failed, the thirty-seventh
  head) — and that head is now on main via the merge, so the audit red no
  longer rides on main's content. #827's head `3c742b57` failed (run
  46075076202, 22:11–22:18 CST) with the same 9-violation signature — the
  thirty-eighth failed head — but its base `be7666cd` predates #825's fix; a
  rebase onto `da839841` should clear it. The rebase has happened: #827's head is now `6d5805b` on base `975b1474`; its audit PASSED (run 46084557721, completed success) — the rebase cleared it, and #827 merged with the audit green.** #831's head `3f5fdd6c` also PASSED (run 46088739634) — the third green audit head in a row; the audit red now rides nowhere. **The red on #857's head `e8c24d4` was a 10 px "Earned" label under the audit's 11 px floor; fixed (11 px), and #857 merged with the audit green.** **Dec 3–4:** the audit is green on the #909 head (`156a810`, run 47247614672) — confirming the Home-crash hypothesis behind the two theme-scan `--states` failures on the #907/#908 heads. #925/#927/#928 heads' audits are in progress; #928's first head `4406b3a` failed CI on one sound-frost test (fixed on head `0e720e4`, CI green). Not a required check, so the PRs
  merged with it red; the mobile-fix session owns the fix. #798's audit run was cancelled by a rebase — no completed
  audit on its merged head; #805's first audit run was cancelled by a new
  push, its new head's audit failed (run 45943457628).
- Vercel's free-plan deploy limit (`api-deployments-free-per-day`, over 100) hit the night of 2026-11-26 (~22:52 CST); it reset Nov 27 and previews are landing again (#831's preview DEPLOYED 18:37 CST Nov 27). **Hit again the night of Dec 3–4** — the merge burst + rebases burned through the 100/day: preview deploys failed for #921 (23:57 CST), #927, #928 and #920 (00:44–00:58 CST). No code fix — RULES 9: fewer deployments, not a bigger plan; previews fail until the limit resets.
- Supabase free plan: "grace period is over" banner. Database 23 MB, storage
  46 kB, 20 users, ~200 requests/day — all well inside the limits, so the
  overage is something only the dashboard shows (likely egress or Realtime).
- `npm audit`: production deps clean; 7 high in dev tooling only (`braces`
  via Tailwind's watcher and `eslint-config-next`; fix needs upstream) —
  BACKLOG 3.1.
- Security advisor: `SECURITY DEFINER` RPCs callable by anon (11) and signed-in
  users (39 more, 2026-10-25 advisor) — the intended API, each gated, reviewed in
  `database-and-security.md` §2.D.


## 2026-12-16 — moved out of STATE.md's "Resume here" (handoff of 2026-12-14)

1. **Handoff, 2026-12-14 (main `c002c13`, #1210).** Everything merged is on `main`; each PR has its note in `sessions/` and `git log` is the full list. Dec 12–13 added Run D D2–D7, the Studio's seven sections, the Caps zones and layers, split screen's phone form (#1209), the island's owner deck order (#1210), Sign in with Google, moderation of shared links, notification switches and per-project mute, print suite hub and redo coverage. **Open PRs:** #1181, #1171, #1168, #1160, #1159. **Open issues (these come before the backlog, RULES):** #1091 `e2e-red` (since Dec 10), #1099 `smoke-red` (since Dec 11), #1207 the nightly review; neither red is reproduced (a cloud container cannot run e2e). **Migrations:** production and staging match `main` through `20261215130000` and the drift check is green (3817 objects, 2026-12-14, run 49421706353); see item 2 for what the 2026-12-14 reconciliation fixed. The older handoff text (Dec 12) moved to [STATE-history.md](STATE-history.md).

## 2026-12-12 — moved out of STATE.md's "Resume here" (handoff of 2026-12-09)

The handoff item and the migration record as they stood on 2026-12-09, kept for the history of what was applied when.

1. **Handoff, 2026-12-09 (main `1615378`, #1066 Dec 7; no merges Dec 8-9).** Everything merged is on `main`; each PR has its note in `sessions/` and `git log` is the full list (this item used to carry a line per merged PR and per sweep; that history lives there, not here). **Open PRs:** #955 the projects page head (still wanted - main still hides the title; conflicted since Dec 4, needs a refresh from `main` in a session that can verify locally), #1072 over-budget alert in the database (migration `20261207000500`, refreshed with `main` 2026-12-09; this STATE refresh rides it), #1073 lookbook scene labels (migration `20261207001000`, gate fixed 2026-12-09, no auto-merge - apply after merge), Dependabot #1074-#1076 (green). **Open issues:** #985 the nightly review, #316 agent status; #731 closed, nightly e2e green Dec 7, 8 and 9. **Production and staging match `main` through `20261207001000`** (`20261207000500` and `20261207001000` applied via the dashboard to production, then staging, 2026-12-09/10; drift green 2026-12-10, `20261207001000` byte-matches production; see item 2).
   **Nothing is half-started locally.** The local and remote branches that look like leftovers (`batch-nov27`, `finishing-path*`, `deep-brain`, the `worktree-agent-*`, `studio-undo-*`, `sound-batch`, `mobile-audit-call`, `tool-breadth`, `backlog-index`, `rules-merge`, `governance-budget`, `world-building-wip`, the `d1`–`d5`, `wf1` and `hub-*` branches, and more) were compared with `main` by content on 2026-12-05 (`sessions/2026-12-05-alignment-audit.md`): superseded squash-merge residue, do not resurrect. Only the owner can delete branches (the API returns 403); `cavern-offline` (a July fork of an old tree) is the owner's call.
   **What is real and unbuilt** is [BACKLOG](BACKLOG.md): read the item's full text in `backlog-detail.md` and confirm it in the code first (3.56 and the alignment note record what the code already has). Largest value needing nothing outside: FDX notes and page breaks and a Celtx import (4.9), offline per-document sync (4.13), the other context notifications (3.53), the leftovers named in the "To add" lines of 3.52, 4.5, 4.8, 4.15 and 3.21. **Owner calls decided 2026-12-05 (Project OS plan):** rules and steps as data admins edit, crew save in their own department's tools, launch is film complete with the rest in beta. **Owner calls waiting:** dynamic step config's other two decisions (plan 5), `can_shape_project` delegating to capabilities, the mobile-audit required check, real-device checks of #800–#809 and #816, BACKLOG 3.61's meaning, the `internal.cast_list_backup` drop about 2026-12-17, deleting the dead remote branches.
   **How a PR lands here (learned the hard way):** one push to open, one refresh at merge; `main` moves with every merge and the ruleset needs the branch up to date, so land PRs one at a time (merge, then refresh the next). Auto-merge works (`gh api -X PUT repos/lonerkd/MisfitsCavernB/pulls/N/ccr/auto_merge -f merge_method=squash`). After a migration PR merges: apply the exact file to production then staging, then dispatch `production-drift.yml`; update item 2. Check a push landed with `git ls-remote` against `git rev-parse HEAD`, never `echo $?`; the pre-push typecheck takes minutes, so run it in the background. Never `git add -A` in a worktree with a symlinked `node_modules`. The generated `database.types.ts` is the generator's raw output (no formatter). A PR body needs a literal `Verified:` line or the gate fails it.

2. **Update 2026-12-09 (night): `20261207000500` (`projects_over_budget`, #1072) was applied via the dashboard to production, then staging, after merge; drift dispatch run 48483341911 green on `8a90932`. Production and staging match `main` through `20261207001000`.** Earlier: **Update 2026-12-06 (evening): `20261206000300` (companion packs' approval gates enforced by `internal.projects_approval_gate()`, #1020) was applied by the owner in the SQL editor to production, then staging, after merge; drift dispatches 47682458013 and 47682460116 green (the staging apply is the owner's report, not independently read). Production and staging match `main` through `20261206000300`.** Earlier: **Update 2026-12-06 (afternoon): `20261206000200` (`project_formats.kinds` and `graph.items` in `project_state`, #1021) was applied by the owner in the SQL editor to production, then staging; verified in both by catalog read (the column, its check, and the `project_state` body hash `7db15ee9…` equal to the fingerprint's); drift dispatch 47679510823 green. Production and staging match `main` through `20261206000200`.** Earlier: **Update 2026-12-06 (later): `20261206000100` (`project_items`, open entity kinds, #1014) was applied by the owner in the SQL editor to production, then staging, after merge; verified in both by catalog read (RLS on, 4 policies, 3 triggers, `entity_sync` body hash `50c1d0f9…` equal to the fingerprint's, `entities_kind_check` a slug pattern, in realtime); the drift dispatch (47633257646) is green. Production and staging match `main` through `20261206000100`.** Earlier: **Update 2026-12-06: `20261205000800` (`path_rules` and `project_state` carrying `rules`, #996) was applied by the owner in the SQL editor to production, then staging, after merge, and verified in both (RLS on, 4 policies, the `updated_by` index, `project_state` reads the table); drift dispatched. Production and staging match `main` through `20261205000800`.** Earlier: **Update 2026-12-05 (night): `20261205000600` (crew save in their own department's tools, #992; drift dispatch 47575382170 green) and `20261205000700` (`project_state`, #993; drift dispatch 47578323130 green) were applied by the owner in the SQL editor to production, then staging, after merge, and verified. Production and staging match `main` through `20261205000700`.** Earlier: **Update 2026-12-05 (evening): `20261205000500` (move a shoot day, #988) was applied by hand to production, then staging, after merge; drift dispatched. Production and staging match `main` through `20261205000500`.** Earlier: **Update 2026-12-05 (afternoon): `20261205000400` (per-slot audition sides and `set_arc_positions`, #986) was applied by hand to production, then staging, after merge; drift dispatched. Production and staging match `main` through `20261205000400`; `20261205000500` (move a shoot day) follows its own PR.** Earlier: **Update 2026-12-05 (later): `20261205000300` (snippet triggers on the stash, #979) was applied by hand to production, then staging, after merge; drift dispatch run 47492578959 green. Production and staging match `main` through `20261205000300`.** Earlier: **Update 2026-12-05: `20261205000200` (review draft restore, #974) was applied by hand to production, then staging, after merge; drift dispatch run 47480599006 green. Production and staging match `main` through `20261205000200`.** (Not listed by name in the migrations history of either project, only in schema: `20261203000300` and `20261204000100`; the drift check compares schema and is green.) Earlier: **Update 2026-12-04 (late): `20261204000200` (the Guide's self-proving steps, #957: `project_progress` gains `scenes_read` and the paperwork counts) was applied by hand to production, then staging, after #957 merged; the drift check (dispatched) ran green.** Earlier: **Production and staging match `main` through `20261127000800`; production alone through `20261203000200` (drift diff, Dec 4 06:01 UTC); `20261203000300` reported applied to production and staging and verified in both by the #925 session — the next drift run confirms production, and staging's `20261203000200` apply is not sweep-verified** (applied by hand after each merge, production then staging, then the drift check: `20261127000100`/`200` from #825; `000500`/`510`/`520` board pins, access and expiring link from #837; `000300`/`310` casting photos and audition days from #855; `000400`/`410`/`420` character cards, arcs and relationships from #856; `000700` the finishing path from #857; `000800` casting auditions and history by character from #862, which also adds the auditions line to the definer `internal.characters_rename`; `20261129000100` portfolio/media reports from #871; `20261129000200` context notices from #873; `20261129000500` finishing-step owner removes from #874; `20261129000600` shoot-day freeze from #875; `20261130000100` finishing-path reset owner from #876; `20261203000100` jobs rate_type 'daily' from #887; `20261203000200` budget fringes / `budget_items.lab_days` from #906 (in production by the Dec 4 06:01 UTC drift run — its diff listed only brain_decisions objects as missing); `20261203000300` brain_decisions from #919 (reported applied to production and staging and verified in both by the #925 session, Dec 4 — table present, 4 policies, RLS on, touch trigger present; the next drift run confirms). Drift schedule runs 46494758107 (Nov 30) and 46797803909 (Dec 2) green on HEAD `40e80c5`, and the push drift run 47073135880 green on `8675490` right after the #887 merge, so production matches main through the newest migration; the Nov 29–30 set's staging apply is not verified by this sweep. The push drift run on each merge fails first because the migration is not applied yet at that moment: apply, then dispatch — except #887, whose migration was already in production at merge time, so its push drift run passed first try). (Cosmetic: `20261123000200`, `20261123000300` and `20261126000100` are in the schema of both projects but absent by name from the migrations history table; the drift check, which compares schema, is green. Staging's schema for those three was not independently re-checked.) Through `20261126000100` (casting notes and candidates keyed by character, applied by the owner to production AND staging 2026-11-26 ~20:53 CST; drift re-run 45931715972 green; before it `20261123000300` shoot-soon permit notices, `20261123000200` phase cast complete, `20261123000100` held pushes released after quiet hours, `20261122000700` call-sheet safety, `...000600` schedule versions, `...000500` budget fringes, `...000400` free project, `...000300` notification timing, `...000200` budget approval and cut lock, `...000100` casting candidates, `20261121001000` the over-budget alert, and every earlier file). **Checked 2026-11-24**: the three 2026-11-23 files were applied to production and then staging that day, the post-apply checks matched on both projects, and the Production Schema Drift run passed; run the drift check after the next one. `node scripts/check-state-facts.mjs` warns whenever a newer migration file exists than the one named here, so update this line when you apply one. **Apply a migration from its file exactly as written** (a stripped blank line changes the body hash and fails drift). **Demo data on production (2026-11-22, applied at the owner's request):** the owner's two accounts, `loner` and `thekid`, hold sample worlds (all `is_sample`, additive, their real projects and profile text untouched; `loner` 17 sample projects, `thekid` 5, plus 10 new sample people). The writing-streak blocks were deliberately not applied. Rebuild with `npm run demo:sql -- --username <name> --set <set> --seed <name> [--no-notifications]` (`tools-and-access.md` §10: validate, rehearse locally, then apply).

## Earlier — Launch-grade repository practice (3.16)

Branch `claude/repo-practice` (off `main`). No migration, no app code —
files and workflows only.

- **Files:** `LICENSE` (proprietary; lawyer confirms wording),
  `SECURITY.md`, `CHANGELOG.md` (baseline summarising everything to
  2026-10-08 + the release process), `adr/` (four decisions + template),
  `.gitleaksignore`.
- **CI:** `pr-title.yml` enforces conventional PR titles (the squash commit);
  the `checks` job now runs `npm run test:coverage` with thresholds in
  `vitest.config.ts` (baseline 2026-10-08: statements 49.88, branches 49.72,
  functions 52.29, lines 49.37 over `lib/`; floors re-measured to 47 / 47 / 49 /
  47 on 2026-10-10 after #137's `lib/` code — BACKLOG 3.17 raises them back) and uploads the report;
  `secret-scan.yml` (gitleaks over the whole history — three historical
  findings reviewed: two R2/S3-compatible docs phrases, one expired localhost
  session JWT); `sbom.yml` (SPDX + licence summary artifacts);
  `release.yml` (a `v*` tag must match `package.json`).
- **Owner:** branch protection requiring `pr-title`/`checks`/`database`,
  signed commits, the first `v*` tag, the lawyer's OK on `LICENSE`.

## Earlier — Password recovery (3.4)

No migration.

- **Forgot password** on `/auth` (link under the password box, or `/auth?forgot=1`): sends the reset email and gives the same answer whether or not the address has an account. Only a rate limit or a dead connection is shown.
- **`/auth/reset`**: the email link signs the person in with a recovery session; they choose a new password (common-password, email-based and leaked-password checks, confirmation) via `updateUser`. An expired, used or foreign-browser link says so and offers a new one. Logic in `lib/auth/recovery.ts` (tested).
- `supabase/config.toml` allows `/auth/reset` on any local port. **Owner**: add the production URL to Auth › URL Configuration (BACKLOG §1).
- Test: `e2e/password-recovery.spec.ts` reads the email from the local mail catcher (request → email → new password → old one refused → new one signs in), plus unknown address, bad email, expired link.
- Process: my first e2e runs used the shared folder's `.env.local` and created two throwaway accounts in production; they are left for the owner to delete. Run e2e from a worktree with the local stack's keys (`supabase status -o env`).

## Earlier — Data access through `lib/`, and lint keeps it there (PR #137)

No migration.

- **BACKLOG 3.2 is down to one file.** Every page and component now
  queries through `lib/supabase/*` (new: `project-hub`, `scripts`,
  `campaigns`, `audio`, `media`, `today`, `client-errors`; the call sheet
  through `studio.getCallSheetView`), and `eslint.config.mjs` fails
  `supabase.from()` in `app/` and `components/`. The one exception is the
  auth callback, left until the password-recovery work lands. Server
  routes keep their own clients. Found on the way:
  - **Story beat → script (BACKLOG 3.8, done)**: the beat board's **Add to
    script** appends a beat to the project's script (starting one if none)
    as a Fountain section + synopsis — notes that don't print. The server
    appends in one statement (`append_to_script`, invoker, RLS decides) and
    an `append` broadcast makes open editors add it to their own copy, so a
    co-writer's unsaved typing is kept. The beat records its `script_id`
    ("In the script ↗"). `e2e/beat-to-script.spec.ts`: two sessions, the
    writer's saves held while the beat lands — both kept, once each; an
    outsider and anon can't append. Limit: an editor that's offline when the
    beat lands still overwrites it on reconnect (whole-document sync).
  - **Emphasis while writing (BACKLOG 3.7, done)**: `*italic*`, `**bold**`,
    `***both***`, `_underline_` (nested, `*` literal) are drawn styled in
    the write surface with dimmed markers (`lib/scriptos/emphasis.ts`, unit
    tests). The markers stay in the text and Courier Prime is monospaced in
    every face, so the caret never drifts — `e2e/emphasis.spec.ts` checks
    the styled line is as wide as the plain one. Source and export unchanged.
  - **One SELECT policy on `jobs` (BACKLOG 3.9)**: migration
    `20261007010000_jobs_one_select_policy` merges the two read policies
    (same meaning); `tests/integration/hiring.test.ts` checks who reads open
    and closed postings (anon, outsider, poster, applicant). Whole
    integration suite: 301 pass. **Not yet applied to production.**
    Integration tests now start on Windows (the setup ran `npx` without a shell).
  - **Sign-in, again**: a lost input event followed by any re-render still
    blanked the email (the controlled field wrote its empty state back). The
    fields are uncontrolled now (read from the form on submit); a second
    test in `e2e/auth-validation.spec.ts` fails on the old code.
  - **Share links unfurl (BACKLOG 3.11, done)**: `/p/<token>` is now a
    server page (`generateMetadata` through the public client: title,
    description or role · year · author, a picture; never indexed) around
    the client view (`PortfolioView`). `e2e/share-pages.spec.ts` checks the
    server HTML and, signed out, that `/m/<id>` serves a published upload
    and stops when it's unpublished or the project goes private.
  - **One permission model (BACKLOG 3.10, done)**: the client's old global
    roles (`lib/os/permissions.ts`, `access-matrix.ts`, four unused hooks,
    project-access loading) are gone. The session carries `isAdmin`; pages
    use `ProtectedPage require="admin" | "signed-in"` (tested in
    `lib/os/guards.test.tsx`); projects use `useCanShape`. RLS is the model.
  - **Phone layout (BACKLOG 3.6, done)**: with a long project or script
    name, the Lounge header ran off the screen, the editor's status bar
    wrapped onto three lines, a Today card and the Crew switch grew past the
    screen, and Export's menu was clipped under the script. All fixed;
    `e2e/mobile.spec.ts` now sweeps with long names (the old short name hid
    every one) and covers `/editor`, its status bar and Export.
  - **The editor started a second, empty screenplay** for a project when
    looking up its script failed — tested by failing the request in the
    browser (`e2e/editor-project-script.spec.ts`, fails on the old code).
  - **A task added while the project page's panel loaded vanished** (saved,
    but the late load put back the old list). A load a write overtook is
    now fetched again.
  - **The pitch board made a second board** when looking up the existing
    one failed; that failure now stops it.
  - **Uploaded sound effects saved to a project never played**, in
    Soundtrack or the editor (Play wrapped their URL in a second storage URL).
  - Promos: a failed campaign save or delete said nothing useful; tested
    (add, move to Live, delete) in `e2e/project-manager.spec.ts`.
  - Lounge member rights ignored failed saves; the call sheet hung on its
    skeleton when a load threw; an outsider's call-sheet link is tested
    ("not found", nothing shown).
  - **Settings › Export could download an incomplete file** (each failed
    query became an empty list); it now fails with a message.
  - My Jobs counted applicants with one query per posting; now one.
  - Silent load failures on these pages now show a toast or message.
  - Unused helpers removed, among them `searchJobs` (typed text straight
    into a PostgREST `or()` filter).
- **Sign-in lost the email under load** (`app/auth`): an input event lost
  during hydration left text in the box but not in state, and typing the
  next field blanked it. Every change and the submit now read all fields
  from the form. The cause of the remaining e2e sign-in flakes; test in
  `e2e/auth-validation.spec.ts` fails on the old code. **Heads-up**: the
  password-recovery work (3.4, another session) also edits
  `app/auth/page.tsx` — whichever lands second merges the two.
- **Sessions share the Windows checkout**: another session switched it to
  its own branch mid-task. Branch work for #137 now happens in a worktree
  (`../MisfitsCavernB-design-scales`, served on :3100).
- The overview and production manager on the project page turned failed
  queries into zeros; they now say so. Test: `e2e/project-manager.spec.ts`
  (owner and crew, survives a reload).
- **17 stale remote branches deleted** (owner's command; each tip matched
  the audited one first). `claude/design-scales` kept — it carries #137.
  Not in the audit, left alone: `claude/state-assessment-testing-r0tf3y`.
- **Run driver** stops only what listens on its port (it ran
  `taskkill /im node.exe`).
- Tests: new `e2e/your-data.spec.ts` (profile, directory, export file);
  `e2e/hiring.spec.ts` checks the My Jobs applicant count.
- Windows notes: npm there strips the lockfile's `libc` fields (check a
  bump changes only its own lines); `npm run stack:up` fails (POSIX `/tmp`
  path handed to Node) — run its steps by hand.

## Earlier — Script share links: the token is the only way in (3.3)

Migration `20261006000000_script_share_links.sql` — applied to production
2026-10-07 (owner, SQL editor); production matches the snapshot.

- **The leak, closed**: the anon policy "Shared scripts publicly viewable"
  (`using (shared = true)`) and the same arm in "scripts view" let anyone
  list every shared script without its link. Both arms are gone; a link
  resolves only through `get_shared_script(token)` (definer: the exact
  token while `shared`; the words and the author's public profile). In
  production 0 of 41 scripts were shared, so nothing was exposed.
- **Who shares**: `internal.scripts_share_guard` (trigger) — only the
  owner, or a project script's shapers, may change `shared` or
  `share_token`; tokens under 24 characters are refused. A new token is a
  revoke. Viewers still edit the words.
- **`/s/[token]`** is server-rendered through the public client: link
  previews (title, writer), never indexed, no cache — off or a new link
  closes it at once.
- **The editor's Share** (`components/editor/ShareScriptButton.tsx`,
  `lib/scriptos/share.ts`): link on/off, copy, new link (confirmed);
  shown to whoever the database lets share; every save checks its error.
- **Pitch board** says "This is public" (blocks are readable by everyone
  by design); its copy-link checks for failure.
- Tests: `tests/integration/script-share.test.ts` (11, failed 9 before the
  migration — the leak reproduced); `privacy.test.ts` updated (it asserted
  the leak); `e2e/script-share.spec.ts` (on, read signed out, new link,
  off); `lib/scriptos/share.test.ts`. Docs: `database-and-security.md` §C
  and the §2.D allowlist, bible 04/08/11, BACKLOG 3.3 removed, 3.11
  narrowed to `/p` and `/m`.
- Verified: typecheck, lint, unit tests, integration (all files), build,
  drift snapshot and types regenerated; e2e: script-share, accessibility,
  route-smoke, legal, writing-loop.

## Earlier — Restructure phases 1–2: clean-up and The Cavern

No migration.

- **Brand**: the product is **The Cavern** everywhere it's named — titles
  and metadata, the manifest (`name` The Cavern, `short_name` Cavern), the
  service worker, share and press pages, Discord sender, Spotify player,
  export filename, legal (`LEGAL.product` The Cavern, `LEGAL.maker` Misfits
  Cavern; effective date moved to 6 October), README, package name
  `the-cavern`, doc headings. Misfits Cavern stays only as the maker:
  the landing tag reads "The Cavern", the hero is the mark in 3D
  (`Mark3D`: three.js loaded after the page, lit by its own moon, turns
  with the pointer or a drag; the flat mark is the fallback), "by Misfits
  Cavern" under it (owner's call, revising "THE CAVERN" as a wordmark);
  the footer reads "The Cavern · by Misfits Cavern ·
  © 2026 Peter Olowude". "Welcome back, misfit." and the `mc_`/`mc-`
  prefixes stay.
- **The mark in the app**: `components/brand/Mark.tsx` (R13 in theme
  tokens) replaces the "MC" text in the nav, Studio, projects, jobs,
  Lounge and portfolio headers. `public/` gets the R13 icons
  (`icon.svg`, `favicon-32.png`, `apple-touch-icon.png`, 192/512 and
  maskable PNGs); `app/layout.tsx` declares them; the service worker cache
  is `mc-shell-v3` so installed apps refresh.
- **Clean-up**: deleted `hooks/useColorExtractor.ts` and
  `components/ui/AmbientGradient.tsx` (unused); `types/screenplay.ts` →
  `lib/scriptos/types.ts` (17 imports); `docs/` → `.cavern-intelligence/archive/`;
  dead `tsconfig` aliases (`@/types`, `@/hooks`, `@/utils`, `@/styles`)
  removed; CI's docs-only filter no longer lists `docs/`.
- Docs: bible gaps closed (01, 03, 05, 08, 10), `restructure-proposal.md`
  phases 1–2 marked done, `brand/README.md` says how the icons get into
  `public/`; BACKLOG 3.12 done and removed, 3.13 narrowed.
- The landing tagline was drawn at 45% opacity (2.3:1); now `--fg-dim` at
  full opacity (the 4.5:1 floor) — axe caught it once the hero loaded later.
- Verified: typecheck, lint, unit tests (479, 7 new for the 3D mark's
  geometry), build, budget (36 pages; `/` 291 kB — three.js isn't in the
  first load); the landing (at rest, hovered, dragged) and showcase looked
  at on desktop and phone.

## Earlier — The bible: the whole suite, top to bottom

No migration. Docs and two scripts only.

- **`.cavern-intelligence/bible/`**: a front door (`README.md`: ecosystem
  map, the threads that tie it together, how to refresh), eleven chapters
  (shell; account; home, Today and projects; ScriptOS; Studio; Lounge and
  sound; the network; public pages; admin; platform systems; rulesets — the
  RLS permission matrix and phase gating), each with its screens, states,
  rules, connections and known gaps.
- **Generated**: `npm run bible` → `bible/inventory.md` (34 pages, 5 API
  routes, what each touches, tables → routes, functions, specs → routes);
  `npm run bible:shots` → 96 screenshots (desktop + phone) of every page on
  the demo world (local stack only).
- **Audit** (`bible/audit-2026-10-06.md`): shared scripts are readable
  without their link (3.3, security); no password recovery (3.4); two phone
  layout bugs (3.6); `jobs` double SELECT policy (3.9); an unused permission
  model (3.10); share pages without previews (3.11); no admin catalogues or
  moderation (3.14); no email (3.15). All in BACKLOG.
- **Docs that had drifted, corrected**: `scriptos-engine.md` (no worker, no
  `script_versions`: the real sync, conflict rule, offline queue and
  revisions), `routing-and-surface.md` (`/shared`, `/api/links`, `/m`; the
  data-layer claim), `database-and-security.md` (portfolios are public),
  `conventions.md` §5 (the hooks the UI really uses), the definer count (24).
- **`restructure-proposal.md`**: the plan for folders, logic and the brand,
  for sign-off. Found two dead files (`hooks/useColorExtractor.ts`,
  `components/ui/AmbientGradient.tsx`).
- Dependabot #135 (4 updates, approved) is green; the merge needs the owner
  (the session's merge was refused).
- **Brand**: five rounds of the mark with the owner (`brand/concepts/`,
  sheets by `node scripts/brand-sheet.mjs`); **R13 chosen** — Assiniboine
  and Rundle make the M, lit by the crescent C. `brand/mark/` holds the
  mark, a small cut and a one-colour version; `node scripts/brand-export.mjs`
  makes the iPhone, manifest and favicon icons. Owner decisions in
  `restructure-proposal.md`; launch-repository practice is 3.16.
- **One source of rules**: `.cavern-intelligence/RULES.md` replaces
  `AGENTS.md`'s hand-written rules, `CLAW.md`, `playbook.md` and
  `sync-protocol.md` (all drifted). `CLAUDE.md`, `AGENTS.md` and
  `.github/copilot-instructions.md` are generated from it by
  `npm run sync-intel`; CI's `checks` job fails if they drift. The
  SessionStart hook is gone (CLAUDE.md's imports replace it). `INDEX.md`
  is the map: one home per fact.
- **Skills restored**: `supabase` and `supabase-postgres-best-practices`
  were dangling links since July (`65bb696` deleted their files); now real
  folders in `.claude/skills/` with `skills-lock.json` (`tools-and-access.md` §4).
- **Old agent tooling removed**: `.harnesskit/` and `progress/` (a September
  harness; nothing referenced them).
- Naming: The Cavern is the product, Misfits Cavern the company
  (`overview-and-goals.md`); the rename is 3.12.

## Earlier — Lint pass 3: no hidden dependencies

No migration.

- **`react-hooks/exhaustive-deps` has no disables left** (was 20). Each hid a
  dependency; now an effect event (`useEffectEvent`) wraps the helper or
  callback the effect calls (editor mount + project follow, jobs, project
  hub, script sync's remote handler, voice presence, on-set offline seed,
  phase reveal, the island's Caps Lock keys), or the effect depends on
  extracted keys (Lounge crew, island project switch) or memoised values
  (island apps, CutPlayer embed, split-pane refs, CastingBoard loader).
  The editor's keydown handler is a plain function (its `useCallback` hid
  stale helpers and memoised nothing).
- **`usePillStage(descriptor)`** no longer takes a hand-kept deps list: it
  republishes when the JSON of what it shows changes (6 pages updated).
- **Every remaining disable carries a `-- reason`**: 22
  `@next/next/no-img-element` (signed storage URLs, pasted links,
  third-party thumbnails — `next/image` doesn't fit) and 2 justified
  `set-state-in-effect`. Patterns in `conventions.md` §10.
- Lint, typecheck, unit tests (472), build: clean.

## Earlier — `has_discord_webhook` is gated

Migration `20261004010000_discord_webhook_gate.sql` (applied to production;
fingerprint checked).

- The definer-function review found one function without a check:
  `has_discord_webhook(cid)` told any signed-in user whether any channel had
  a Discord webhook. It now answers only for someone who can manage the
  channel (`can_manage_channel`) — the people who set or remove the webhook,
  and the only caller (the channel-manage dialog). Same signature and
  grants; only the body changed (one fingerprint line).
- `tests/integration/discord-webhook.test.ts`: the owner sees true; crew who
  can't manage the channel and an outsider see false. Full integration
  suite: 289 pass.

## Earlier — Definer-function review; README

No migration.

- **The definer-function allowlist** (`database-and-security.md` §2.D): all
  32 `SECURITY DEFINER` functions in `public` that anon (9) or signed-in
  users (23 more) can call, each with the check it makes, read from
  production. New ones join the list in the PR that adds them. One has no
  gate — `has_discord_webhook` answers for any channel to any signed-in user
  (a yes/no; ids are unguessable) — BACKLOG 3.11.
- **README** rewritten for what the suite is now (Next 16 / React 19, the
  local stack, the real `lib/` map, the knowledge hub); the dated audits in
  `docs/` are marked as historical snapshots.

## Earlier — Hook tests

No migration.

- **The shared hooks have unit tests** (28, in a jsdom environment):
  `useOnChange`, `useLoad`, `useDeviceValue`, `useSearchParam` /
  `useHydrated`, `useMediaQuery` (`lib/hooks/*.test.tsx`), `useLiveRows`
  (`lib/studio/live.test.tsx`) and `useOnSetSync`
  (`lib/studio/useOnSetSync.test.tsx`). They pin down what the lint-pass-2
  rework relies on: a key switch never shows the previous key's data, a late
  answer for an old key is dropped, a reload can't erase a local write,
  newer `updated_at` wins, the offline queue is counted per project and sent
  in order when the connection is back.
- How: `@testing-library/react` + `jsdom` (dev deps); a test file opts in
  with `// @vitest-environment jsdom` and is named `*.test.tsx`
  (`vitest.config.ts` includes them). Vitest runs without globals, so each
  file calls `afterEach(cleanup)` — without it, hooks from earlier tests stay
  mounted and react to later events.
- 472 unit tests in all.

## Earlier — Dependency fixes; one scheduler

No migration.

- **`npm audit fix`** (patch bumps only: `dompurify`, `fflate`,
  `brace-expansion`, `postcss-selector-parser`, the Next ESLint config):
  production dependencies report **0** vulnerabilities. Left: 7 high in dev
  tooling only (`braces`, via Tailwind's file watcher and
  `eslint-config-next`), fixable only with breaking `--force` — watched in
  BACKLOG 3.1.
- **One scheduler**: deleted `lib/scriptos/schedule.ts`
  (`generateShootingSchedule`) and its test. It worked from the parsed
  screenplay text; its Studio card went with the Studio rebuild, once scenes
  synced themselves into the scene index. Auto-schedule is
  `packShootDays` (`lib/studio/shoot-days.ts`, tested); the stripboard
  header, Locations and Scenes show the totals the card did.

## Earlier — Lint pass 2: every React Compiler rule is an error; the knowledge hub audited

No migration.

- **Lint pass 2 done (#120 + this PR).** 121 → 0 warnings; `refs`,
  `preserve-manual-memoization` and `set-state-in-effect` are errors, like
  the rest. The patterns — and the small hooks added for them — are in
  `conventions.md` §10: `useOnChange` (state that follows a value),
  `useLoad` (data for a key, stale answers dropped), `useDeviceValue`
  (localStorage read while rendering), `useSearchParam` / `useHydrated`,
  `useMediaQuery`; state tagged with the key it answers (`{ projectId, rows }`)
  so "loading" is derived; loaders set state only in promise callbacks.
- **Behaviour worth knowing**: `useLiveRows` (`lib/studio/live.ts`) now tags
  its rows with their scope (no reset in the effect); the Studio's tab is read
  from the address (`?tab=&view=`) on every render, so links that change it
  while the Studio is open work; Studio scene sync reloads the *current*
  script's scenes (it could reload a previous script's before); the audit log
  search filters the loaded page instead of refetching per keystroke; the
  split screen renders only after hydration.
- **Knowledge hub audit**: older sessions moved to `STATE-history.md`; one
  scoped backlog (`BACKLOG.md`) built by checking every deferred item in the
  history against the code, production and the advisors — resolved ones
  dropped (strict TS, realtime publication, bucket listing, anon
  `has_discord_webhook`, private-project crew reads, unused deps); the
  session hook now injects the whole of STATE.md.
- Validated: types, lint (0 problems), 452 unit tests, build, page-weight
  budget, and the full e2e suite on the local stack (72/73 first run; the
  phone share-to-Capture case missed a share already in the address at
  mount — fixed, and `mobile.spec` re-run 4/4).
- **Stashes and branches**: the cloud container's "legal" stash is fully on
  `main` (checked line by line). The unmerged remote branches are all merged
  (squash) or deliberately closed — listed for deletion in BACKLOG §1.

## Earlier — Main merged into the design scales (lint pass 1, dialog layer, icons); #96 and #111 merged

No migration.

- `main` merged into this branch (PR #96): #115 (lucide-react), #117 (dialogs
  above the dock) and #118 (lint pass 1). Where both sides touched a line, the
  design scales' values won (11px text floor, radius scale, width tokens,
  16px dialog gutter) and main's structure stayed: error pages link home with
  `<Link>`, `purity` / `static-components` / `immutability` are errors, the
  layout guard checks a dialog's button isn't covered. The island dock kept
  its rewrite (main's only dock change was in the carousel the island removed).
- On the merged tree: types, lint (0 errors, 121 warnings: `set-state-in-effect` 93,
  `refs` 21, `preserve-manual-memoization` 7), 452 unit tests, build and the
  page-weight budget pass.

## Earlier — Lint pass 1 (on main): what the React Compiler rules caught

No migration.

- **148 → 122 warnings; `immutability`, `purity` and `static-components` are
  errors again** (each reached zero). What they found:
  - **Effects calling functions declared below them** (admin, admin users,
    crew, jobs, portfolio manage, the dock's cleanup; the editor's key
    handler and Split listener): moved below, unchanged. Worked at runtime,
    but the compiler couldn't prove it. (`set-state-in-effect` rose 90 → 94:
    it can now see into those functions.)
  - **Time read while rendering** (job "days ago", Lounge activity, project
    timeline): `useNow()` (`lib/hooks/useNow.ts`) reads it once per mount.
    The Lounge loading skeleton's random bar widths, which differed between
    server and browser, are fixed.
  - **Button's `MotionLink` was created inside the component**, so every
    render made a new component type and remounted the link (losing its
    hover/tap state). Made once, at module level.
- Error pages' "Go home" / "Back to projects" are `<Link>`s, not buttons that
  set `window.location`; jobs' "sign in to apply" and profile sign-out use the
  router (profile now matches Settings and ⌘K).
- Unused `eslint-disable` comments removed; `eslint.config.mjs` exports a named
  config.

## Earlier — Dialogs open above the dock (on main; the island carries the same layer)

No migration.

- **One layer for dialogs: `--z-modal` (99990)** in `globals.css`, with the
  stacking order written beside it: dock 9999, phone tab bar 10000, dialogs
  99990, toasts 99997, Confirm 99998. On a short screen the dock had covered
  the bottom of dialogs below it — their Create/Save buttons.
- Moved onto it: Start a project, the job dialog, the portfolio Project
  Bible, the editor's title, Character Bible and shortcuts dialogs and its
  error screen, Recruit Talent (crew boards), the pitch deck presenter, the
  phase-unlock reveal, and (already above the dock, now on the token) the
  Lounge and Studio dialogs. Every new full-screen dialog uses
  `zIndex: 'var(--z-modal)'` (or `z-index: var(--z-modal)` in CSS).
- Dialogs that are wider or taller than a phone now fit it and scroll inside
  (`maxWidth`/`maxHeight: 100%`, `overflowY: auto`, 20px gutter).
- Left as they are: the landing page's header menu (`Navigation`, a top
  header, not a dialog) and the Studio drop hint (it ignores the pointer).
- Test: `e2e/layout.spec.ts` opens Start a project on a 640px-tall desk
  screen, scrolls it to the end and checks the Create button is what is drawn
  there; on the old code the dock was.

## Earlier — The island, and dialogs above it

No migration.

- **The dock is now an island** (`components/EcosystemTaskbar.tsx`,
  `components/island/`, `lib/island/`): one surface that rests as a small pill
  (where you are + the page's lead number), shows a hovered zone's controls,
  opens to the whole suite when reached for or pressed, holds a keyboard deck
  open under Caps Lock (1–6 apps, Q–I the page's controls, / search,  split,
  P project, Esc), and shrinks to a dot while you type. Shapes and why:
  `lib/island/mode.ts`; every route's fallback name and next places:
  `lib/island/routes.ts`. Pressing the pill keeps it open (it never presses
  the control that slides in under the pointer). See routing-and-surface.md.
- **It no longer costs pages their bottom edge**: `--taskbar-height` is the
  resting footprint (64px) and doesn't change as it opens; Lounge and editor pad
  only their centre column, so channel lists and side panels reach the foot of
  the screen.
- **Dialogs sit above it**: `--z-modal: 99990` (layer order in `globals.css`).
  Every full-screen dialog uses it and fits a phone screen. Four that lived
  inside a page's own layer (pitch presenter, Recruit, phase-unlock reveal,
  the editor's panel-error screen) are portalled to `<body>` — z-index alone
  could not lift them over the Studio header or the island.
- Lounge and editor now offer real island actions (search messages, pinned,
  find & replace); the shortcuts panel (`?`) lists the Caps Lock keys.
- Tests: `lib/island/island.test.ts`, `e2e/island.spec.ts`, `e2e/layout.spec.ts`
  (rewritten for the island), `e2e/search.spec.ts` (opens search from the
  island). Checked at 390×844, 820, 1280 and a short 1280×560 desk.
- **Settings › Island size** (was "Taskbar Scale", which saved a number nothing
  read): `lib/island/scale.ts`. The island resizes as the slider moves, its
  text never drops under 11px, and `--taskbar-height` follows (64px at 1×).
- **Sign-in keeps what you typed before the page was interactive** (`app/auth`):
  the controlled fields used to blank on the first re-render — it lost fast
  typing and autofill, and was why e2e sign-ins flaked under load.
- Labelled loading skeletons (brief, phase panel, breakdown) now have
  `role="status"` — axe flagged the bare `aria-label` when it caught one.

- **Merged with main (Next 16 / React 19)**: the two design lint rules (11px
  text floor, radius scale) moved from the deleted `.eslintrc.json` into
  `eslint.config.mjs`. On the merged tree: types, lint (0 errors), unit tests,
  build and budget pass; e2e 69 of 70. The one failure, `onset-offline.spec.ts`
  (the day doesn't reopen from the device's copy after an offline reload —
  stuck on "Loading the schedule…"), fails the same way on plain `main` on
  this Windows machine with the older local Chromium (1228), and passes in
  main's CI. Worth a look on a second machine before trusting either result.
  Locally, Playwright 1.63 wants a newer browser: run with
  `MC_LOCAL_CHROMIUM=<path to an installed chrome.exe>` or `npx playwright install`.

## Earlier — Type, layout and imagery tokens

Direction in `docs/DESIGN_DIRECTION_2026-09.md`. Text floor 11px, radii and container widths snapped to the scales in `globals.css`, Courier Prime loaded as `--script`, lint enforces text size and radius. **Checked in a browser** (local Supabase, production build, 1280px): breakdown and stripboard show no wrapping or overflow and pass axe; stripboard strip headings and cast lines ellipsize by design in the 256px day column. Checked at 1024 and 768 too: fixed the empty-state icon (invalid margin, not centred) and hid the editor beat-rail labels below 1100px, where they overlapped the script.

## Earlier — What the database advisors found

Migration `20260930010000_advisor_fixes.sql`, **applied to production on
2026-10-01** (PR #116). Production was at main's fingerprint before (1671
lines) and matches `supabase/schema.fingerprint` after (1738 lines, md5
`e2b521d7788f2796b7b3d0c9dc42600f`); the advisors, re-run, no longer flag
`sfx_assets`, per-row `auth.uid()` or unindexed foreign keys. What Supabase's
security and performance advisors had found:

- **Sound effects leaked across projects**: `sfx_assets` was readable by
  anyone, signed in or not (`USING (true)`), though every sound belongs to a
  project — Soundtrack › SFX listed everyone's. Now the uploader and anyone who
  can open the project; only the uploader renames or removes. (No rows existed
  in production, so nothing was exposed.) Test shown to fail on the old rule.
- **auth.uid() once per query** in the 9 policies that still called it per row
  (Spotify connections, portfolio blocks, script annotations, Discord
  webhooks, sound effects).
- **Writes split from reads**: 12 tables had a `FOR ALL` write policy beside a
  `SELECT` policy, so every read ran both; the writes are now INSERT / UPDATE /
  DELETE policies (same people, same rules). Portfolio media had the same
  owner policy twice — one set now. Job applications: one read policy.
- **47 foreign keys got covering indexes** — joins, and the `ON DELETE`
  actions behind account deletion, no longer scan whole tables.
- Left as they are, on purpose: the advisors' "SECURITY DEFINER callable"
  warnings (those are the app's RPCs, each checking the caller itself),
  "unused index" notes (little traffic yet), and the two `jobs` read policies
  (`internal.applied_to` isn't granted to anon).
- **Yours to switch on**: leaked-password protection (Supabase dashboard ›
  Auth › Passwords).
- Tests: `tests/integration/advisor-fixes.test.ts` (sound effects as owner,
  crew, outsider, signed out; portfolio owner-only writes); the whole
  integration suite (43 files) passes on the rewritten policies.

## Earlier — Next 16 and React 19

No migration.

- **Next 16.3 + React 19.3** (Dependabot #103), ESLint 9, `eslint-config-next`
  16. What it took:
  - `middleware.ts` → **`proxy.ts`** (`export async function proxy`) — Next 16
    renamed the convention; the gating is unchanged.
  - Dead webpack externals (`pino-pretty`, `lokijs`, `encoding` — nothing uses
    them) removed from `next.config.js`.
  - Two ref props typed `RefObject<… | null>` (React 19 types).
  - **Lint on the ESLint CLI** (`next lint` is gone): `eslint.config.mjs`
    (flat config, Next's core-web-vitals rules), `npm run lint` = `eslint .`,
    the pre-commit hook lints staged files with `eslint`. The React Compiler
    rules that came with it (react-hooks v7: set-state-in-effect, refs,
    immutability, purity…) flag ~140 existing patterns; they are **warnings**
    until that code is reworked — `npm run lint` shows them.
- **Built with webpack, not Turbopack** (`next build --webpack`; `vercel.json`
  pins Vercel to `npm run build`). Measured in a browser, gzipped JS a first
  visit loads: Next 15 / Next 16 webpack / Next 16 Turbopack — `/` 367 / 360 /
  391 kB, `/auth` 348 / 341 / 374 kB, `/showcase` 378 / 397 / 427 kB. React 19
  costs ~nothing; Turbopack's chunking costs 25–50 kB a page, so it waits.
  `next dev` uses Turbopack (fast, no bundle cost).
- **Sign-in page**: the validator (zod) loads on submit, not with the page.
- **Page-weight budget** reads Next 16's per-page manifests (webpack or
  Turbopack); `performance-budget.json` re-baselined on this build (the new
  count includes every client module a page's tree references, so the numbers
  are higher than before for the same code — compare only against themselves).
- **Dependabot no longer opens major-version PRs** (`ignore` semver-major for
  npm and Actions): those are migrations, done on purpose like this one.

## Earlier — Dependency updates (1/2): patches, Vitest 5, and what the new checker found

No migration.

- Minor/patch updates (Dependabot #108's set): `@supabase/ssr` 0.12.7,
  `fast-average-color`, `zustand`, `@playwright/test` 1.63, `autoprefixer`,
  `axe-core` 4.13, `pg`, `postcss`; `actions/setup-node` v7 (#101).
  Already merged from Dependabot: `actions/checkout` v7, `actions/upload-artifact`
  v7, `framer-motion` 13.
- **axe-core 4.13 found real low-contrast text**: the project page's
  department labels (Script, Studio, Jobs…) in theme colours at 7.5px were
  3.7–4.4:1 (need 4.5:1) — `readable()` can't measure `var(--…)` colours, and
  an `opacity: 0.85` made it worse. Theme colours are now mixed toward the
  text colour; the accessibility and themes e2e pass under the new checker.
- **Vitest 5** (Dependabot #104) with `@types/node` 22: all unit and integration tests pass unchanged.

## Earlier — Privacy Policy and Terms

No migration.

- **`/privacy` and `/terms`**, public, for Peter Olowude (an individual, not
  yet a registered business) in Alberta, Canada; contact
  the owner's Instagram, @lonerkid — all in `lib/legal.ts` (change there, and move
  `effective` forward whenever the wording changes).
- Written to match what the app does: what's collected (account, profile,
  work, preferences, error reports kept 30 days, cookieless Vercel
  analytics), who handles it (Supabase, Vercel, Discord, Spotify, Have I Been
  Pwned's k-anonymity check, Openverse, embeds), PIPEDA rights mapped to real
  controls (export, edit, Settings › Delete account), what account deletion
  keeps ("Deleted account" in others' projects). Terms: users own their work
  (a licence only to run the service), collaboration and hand-over rules,
  acceptable use, Canadian notice-and-notice, "as is", CAD $100 liability cap,
  Alberta law. **Not legal advice** — worth a lawyer's read before launch.
- Linked from the landing footer, the sign-up form ("By creating an account
  you agree to…") and the foot of Settings. The landing footer now clears the
  dock (`--taskbar-height`) — its links were underneath it.
- Test: `e2e/legal.spec.ts` (public, names the operator and contact, no
  sideways scroll at 390px, reachable from the landing page and sign-up).

## Earlier — Leaving the suite (and handing a project over)

Migration `20260929090000_account_deletion.sql` (`transfer_project`,
`account_deletion_plan`, `delete_my_account`; 22 author links now clear
instead of blocking or cascading).

- **Settings › Delete account**: anyone can delete their account. Projects
  other people are crew on never go with it — the panel lists them, each with a
  **Hand over** to someone confirmed on its crew (or open it and delete it
  yourself); the delete button stays off until none are left. Then the
  username, typed, and a final confirm.
- **What goes**: the account, profile, the projects only they work on (every
  script, file and note in them — files removed through the Storage API first,
  as SQL can't), portfolio, job posts, applications, notifications and direct
  messages. **What stays**: what they wrote in other people's projects —
  script edits, shots, notes, channel messages, timesheets, audit entries —
  with the author cleared and shown as "Deleted account". A job they posted on
  someone else's project passes to that project's owner.
- **Handing a project over** (`transfer_project`): owner only, to a confirmed
  crew member; the new owner leaves the crew list, the old owner stays on as a
  lead, and the project's job posts move with it.
- The last admin can't delete their account (make someone else admin first).
- Tests: `tests/integration/account-deletion.test.ts` (who may hand over; what
  goes and what stays, row by row; refused while owning a shared project, with
  the wrong username, or signed out), `e2e/account-deletion.spec.ts` (hand
  over, then delete, from Settings). Checked at 390px and 1440px.
- The `profiles.is_admin` "open finding" below was already fixed by
  `20260926030000_privacy_and_integrity.sql` (column grants; `get_my_account`)
  — confirmed in production: neither anon nor authenticated can read
  `is_admin` or `notification_prefs`.

## Earlier — Hearing about problems in production

Migration `20260929080000_client_errors.sql` (`client_errors`, `report_client_error`).

- **The suite reports its own errors**: every crash screen (`app/error.tsx`,
  the admin one, and the new `app/global-error.tsx` for the root layout) and
  every uncaught error / unhandled rejection in the browser
  (`components/ErrorReporter.tsx`) goes to `client_errors` via
  `lib/errors/report.ts` — message, stack, page (no query string), build,
  browser, and who (if signed in). Browser noise is ignored; each error is
  sent once per visit, at most 10 per visit.
- **Admin › Errors** (`/admin/errors`): grouped by message and page, with
  count, people affected, last seen, build and a stack; cleared once fixed.
- The log is safe to expose: anyone can report (signed-out pages count), but
  only through the function, which trims fields and rate-limits (20/min per
  person, 60/min signed out); only admins read or clear; 30 days kept.
- **Vercel Analytics + Speed Insights** (cookieless) on Vercel builds only —
  enable Web Analytics / Speed Insights in the Vercel project to see data.
- Tests: `lib/errors/report.test.ts`, `tests/integration/client-errors.test.ts`
  (personas, trimming, junk, rate limit, no direct writes, admin-only read and
  clear), `e2e/errors.spec.ts` (an uncaught error is logged once and cleared
  from Admin › Errors).


## Earlier — The workflow that guards the suite

No migration.

- **Production drift check can't pass silently**: it fails when the
  `PRODUCTION_DB_URL` secret is missing (it had never actually run), and it
  now also runs right after schema changes land on main.
- **Every e2e spec runs in CI**: 9 specs (sign-up journey, sign-in, credits,
  cut notes, On Set, shot designer, split screen, the writing loop, real data)
  never ran. CI now runs the whole `e2e/` folder against a fresh local stack,
  split three ways in parallel. Two had rotted: the sign-up journey expected
  `/projects` (new accounts land on the welcome steps) and the sign-in smoke
  needed a pre-made account — both fixed.
- **Layout guard** (`e2e/layout.spec.ts`): the dock hides no app, the Lounge
  composer and editor footer stay above it, nothing scrolls sideways — shown
  to fail on the old code for both the dock and the Lounge.
- **Page-weight budget** (`npm run budget`, `performance-budget.json`), checked
  in CI after the build.
- **Fonts self-hosted** (`app/fonts`, OFL): builds no longer fetch Google Fonts
  (the one CI failure this week).
- Dependabot, a PR template, CODEOWNERS, git hooks (lint on commit; types +
  tests on push), Node pinned (`.nvmrc`), `npm run stack:up` for the local
  stack, a wider command allowlist. See tools-and-access.md §7.

## Earlier — Polish: nothing hidden behind the dock


No migration.

- **The dock shows every app**: its strip snapped icons to the centre, which
  with an even number of apps cut one off at each end at desk sizes. It now
  snaps from the start, in the same whole-icon steps as its own drag/fling.
- **The dock says how much room it takes**: it publishes `--taskbar-height`
  (its real height + gap; 0 where it's hidden — phones, sign-in, split,
  shared pages). The Lounge is exactly one screen tall and ends above it, so a
  long channel list no longer pushes the composer (and Send) under the dock;
  the editor's footer sits above it too. Every page already using
  `var(--taskbar-height, 94px)` now gets the true value.
- **Editor**: the beat timeline (Setup, Break into Two, Midpoint…) no longer
  draws over the story map — it shows only when that sidebar is closed. The
  right panel's six tabs keep their labels inside their own tab.
- **Today on a desk**: the Lounge card sits beside "Yours to do" and
  "Updates", as tall as both — no hole under it.
- Projects search placeholder fits ("Search projects, people…").
- **Crew directory**: the search is one compact row like the Projects board
  (icon inside, 40px tall), with matching All / Open / Busy buttons (a
  labelled group, pressed state announced) — it was a tall floating-label
  field with the filters stretched into tall boxes beside it.
- Verified in screenshots at 1440×900; lounge, mobile, accessibility, Studio
  journey and themes e2e pass.


## Earlier — Faster to open (phones first)


No migration.

- **Studio opens with only the tab you're on**: each tab, and each Production
  view (stripboard, money, On Set…), loads when opened — first load 376 kB →
  272 kB.
- **The editor opens without the PDF engine**: jsPDF loads when you export a
  PDF, the revision diff when you open it — first load 478 kB → 347 kB. PDF
  export verified end to end (a real `%PDF` download).

## Earlier — Pocket: the suite on the go

Migration `20260929070000_pocket.sql` (a `note` kind of library item; `ui_prefs.places`).

- **Capture** — the centre tab on a phone. A photo or clip from the camera, a
  **voice memo** (written down as you talk where the browser can: each
  sentence becomes a transcript line stamped at its moment in the recording,
  so it's findable and ready for the paper edit), a **note**, a **link**, or
  anything from files — into the project you pick, two taps. It's in Studio ›
  Library on every device at once.
- **Nothing is lost without signal**: every capture is kept on the phone first
  (IndexedDB outbox, `lib/pocket/outbox.ts`) and sent from there — at once when
  online, otherwise when the connection is back or the app comes to the front.
  What's waiting shows in Capture (retry / discard) and as a badge on the tab.
- **Share into the suite**: installed as an app, Misfits Cavern is in the
  phone's share menu — a link shared from any app lands as a link, text as a
  note (manifest `share_target`). The home-screen icon opens Today, and a long
  press offers Capture, Today and the Lounge.
- **Notes are library items** (`media.kind = 'note'`): words only, never in a
  share link (enforced in the database). Desktop Library has "Note" beside
  "Add link"; notes read as cards, filter as Notes, and are found by search.
- **Continue on the other device**: the suite remembers the last place worth
  coming back to on a phone and on a desk (a script, a Studio tab or view, a
  project page, a conversation) in the account (`ui_prefs.places`). Today —
  and the first page of a visit on the desk — offers "Continue from your
  desktop · 20 min ago: Night Shift — script", switching to the right project
  first. Waved off per device.
- Search moved into More on the phone ("Search everything"), with a search
  button on Today.
- **Small print is readable on a phone**: every size under 10px suite-wide is
  now `max(Npx, var(--mc-min-font))` — unchanged on a desk, 11px at phone
  width (the 390px audit's sub-10px text went from dozens per page to ~0, with
  no new sideways scroll). `.mc-hit` gives small controls (the project page's
  module switches, inline links, "Show all") a thumb-sized touch area on touch
  screens without changing their look.
- Tests: `lib/pocket/places.test.ts`, `lib/pocket/capture.test.ts`,
  `tests/integration/pocket.test.ts` (notes by persona, never shared, words
  only; places validated and private), `e2e/mobile.spec.ts` (Continue from the
  desk, capture a note, share a link in, the phone's place saved).


## Earlier — The suite on a phone

No migration — PR #93 merged.

- **A phone gets its own navigation**, not the desktop dock squeezed: a
  thumb-reach tab bar — **Today · Projects · Search · Lounge · More**. More is
  a sheet with every tool, the project you're working on (switch it there),
  and whatever the page offers in the desktop dock's context capsule ("On this
  page"), so nothing on desktop is out of reach. It steps aside while typing,
  in the editor, and on public pages. Desktop keeps the dock (now with Today).
- **Today** (`/today`) is the working home on the go: the coming days on set
  with your own call time, crew call, weather and the address a tap from maps
  ("Open On Set" on the day); what's yours to do, most urgent first, ticked off
  right there; what's unread in the Lounge by channel and person; updates; and
  each project with one-tap Script / Studio / Schedule. Crew see issued days
  only; the owner sees drafts, marked.
- **The Lounge on a phone** is one pane at a time — channels and people, or
  the conversation — with a back button; links open a conversation directly
  (`/lounge?channel=…`, `?dm=…`), and mention / reply / DM notifications now
  land there.
- **Every route was measured at 390px** (overflow, tap targets, text size,
  iOS zoom): no page scrolls sideways any more; fields don't zoom; Studio
  buttons, chips, toggles, stripboard status and phase "Go" buttons are
  thumb-sized on touch screens; the production board is one phase per screen,
  swiped; the phase rail scrolls instead of overlapping; Jobs' role filter is
  a chip row; the project and Studio headers fit; scene cards stack; the
  editor's beat labels no longer cover the script.
- Tests: `lib/today/core.test.ts` (days, calls, urgency, ordering),
  `e2e/mobile.spec.ts` (tab bar vs dock, Today → tick off a task, More,
  Lounge link → back, no sideways scroll on nine routes, axe on Today).

## Earlier — Links that know what they are

No migration — PR #92 merged.

- **Pasting a YouTube or Vimeo link** into the Library brings the video in
  under its real title, with its channel in the notes — no more "YouTube
  video" cards.
- **Pasting a public Pinterest board** offers to bring its latest pins (up to
  50) into the library as images, on a board named after it, each pin's page
  kept in its notes for credit.
- Both come from public sources with no keys (oEmbed, the board's RSS feed)
  through `app/api/links` — rate-limited, and only ever calling those
  providers with an address rebuilt from a checked one (`lib/integrations/links.ts`,
  unit-tested). No answer means the link is added as it was.
- Spotify sign-in's PKCE verifier and state are now uniformly random
  (rejection sampling instead of `% 62`).

## Earlier — Transcripts and the paper edit

Migration `20260929060000_transcripts.sql` (`transcript_lines`, `set_paper_edit`) — applied to production; PR #91 merged.

- **Every interview, take or recording in the Library has a transcript**
  (video and audio items): paste one in — subtitles (SRT, WebVTT), a
  transcription service's text ("[00:01:23] Ana: …"), or plain paragraphs —
  type lines as you watch (a blank time takes the player's), or **dictate**
  with the browser's speech recognition, each sentence stamped at the
  player's time. Click a time to play from it; the line playing is
  highlighted; find in the transcript; copy it out.
- **Star the lines that tell the story** and they line up in **Studio › Post
  › Paper edit**, across every recording, in order: move them up and down,
  take them out, see the running time, copy or download it for the edit.
- The documentary and podcast guides' "Log your footage" step now points at it.
- Same access as the library (owner and crew; outsiders see nothing); crew
  remove the lines they added, the owner any. `set_paper_edit` is all or
  nothing and runs with the caller's rights.
- Tests: `lib/studio/transcript.test.ts` (parsing every format, stamps, the
  paper edit), `tests/integration/transcripts.test.ts` (personas, bad input,
  deletes, cascade, ordering), `e2e/transcripts.spec.ts`.

## Earlier — Themes for the whole suite

Migration `20260929050000_themes.sql` — applied to production; PR #90 merged.

- **Settings › Appearance › Theme**: twelve presets shown as small previews —
  Cavern, Terminal, Blueprint, Mono, Paper, Editorial, Glass, Neon, Slate,
  Lagoon (light + teal), Forest, Vampire — plus **System** (Paper when the
  device is light, Cavern when dark) and **Custom** (pick a background and an
  accent; text, lines and status colours are worked out from them).
- The choice applies at once, is saved to the account (`ui_prefs.theme`) so
  every device follows it, and is painted before first paint from the device
  copy — a light theme never flashes dark. Old device choices (cyberpunk,
  obsidian) map to Neon and Mono.
- **Every page reads in every theme**: hard-coded white, cream and black were
  replaced with theme tokens suite-wide (`--fg-strong`, `--fg-rgb`,
  `--ink-rgb`, `--surface`, `--sunken`, `--on-accent`, status colours with
  light-theme variants). Colours from data (project accents, crafts, scene
  types) go through `readable()`, now a `light-dark()` pair. axe colour
  contrast is clean on hub, projects, a project, Studio, the editor, Lounge,
  Jobs, Crew, Settings and Profile in the light themes.
- Shared pages (`/p`, `/s`, `/shared`) keep the maker's Cavern look.
- Tests: `lib/themes.test.ts` (every preset's tokens and contrast, choices,
  System, Custom), `lib/color.test.ts`, `tests/integration/themes.test.ts`
  (saved, refused, owner-only), `e2e/themes.spec.ts`.

## Earlier — On set without signal

No migration.

- **On Set keeps working when the connection drops** (basements, fields,
  car parks). A shot got or dropped, a scene wrapped, a clock stamp or its
  correction, a continuity note, a day note — each shows at once; if it
  can't be sent it waits in a queue on the device (`lib/studio/onset-offline.ts`,
  unit-tested) and is sent in order the moment the connection is back
  (`useOnSetSync`). Only the last status of a shot or scene is sent; an entry
  removed before it was sent is never sent; a resend of something already
  saved counts as sent; anything refused is reported.
- A banner says where things stand: "No signal — keep working… 3 changes
  waiting", "Back online — sending…", "3 changes sent".
- **It opens without signal**, too: the last copy of the day is saved on the
  device on every change, and the project list and profile are cached per
  account (`lib/os/boot.ts`), so a cold start offline opens the day straight
  away — boot no longer waits on the network when the device says it's
  offline.
- Photos still need a connection (a continuity photo is a file upload); the
  note can be logged without it. Signing out clears the device copies.

## Earlier — Search everything from ⌘K

Migration `20260929040000_search.sql` — applied to production; PR #88 merged.

- **⌘K (or the dock's search button) now searches your work**, not just
  page names: projects (title, logline), scripts — including what's written
  in them, with the matching line shown — scenes, characters, library items,
  locations, paperwork, tasks and cut notes, plus open jobs and people.
  Word starts match ("harb nig"), and punctuation splits words
  ("mara_okafor").
- A result opens where it lives: a script in the editor, a task on its
  project page, a location in Studio › Locations with its project made
  active, a person on their crew page (`lib/search.ts`, unit-tested).
- `search_suite(query)` runs with the caller's rights, so each table's
  policy decides; project work is limited to projects you own or are
  confirmed crew on, and sample people stay out. Script text has a GIN index.

## Earlier — Who's away on a shoot day

Migration `20260929030000_availability.sql` — applied to production; PR #87 merged.

- **Your profile › Dates you're away**: a day or a range, with a note only
  you see (`unavailability`, your rows alone).
- **The people who plan a production** (owner, leads, contributors) see
  who on it is away — dates only, never the note — through
  `project_availability(project, from, to)`:
  - **Schedule › Call sheets**: a dated shoot day that falls in someone's
    time away says so ("Away that day: mara (Oct 9–11)") before it's issued.
  - **Cast & crew**: each person's coming time away under their name.
- Crew who don't plan the production, outsiders and strangers see nobody's
  dates. Pure helpers (ranges, conflicts, "Oct 3–5") in
  `lib/availability/core.ts`, unit-tested.

## Earlier — Guides, as deep as each person needs

Migration `20260929020000_guides.sql` — applied to production; PR #86 merged.

- **Every project has a guide** (project page, under the brief): the
  workflow that fits it — *Your first short*, *Short film*, *Feature film*,
  *Series*, *Music video*, *Documentary*, *Podcast*, *Commercial*, or *On the
  crew* for someone else's project — picked from the format and experience,
  and switchable. Steps come from one library (`lib/guides/steps.ts`); most
  tick themselves from the project's data (the phase milestones, the
  breakdown, locked revisions), the rest are ticked by hand.
- **How deep it goes is the person's call**: four answers — how much
  they've made, hours a week, who's making it with them, how much
  explanation — asked on /welcome (a new step), the first time a guide
  appears, and in Settings › Workspace. *Walk me through it* adds why, how
  and what to watch for, plus the basics (how a shoot day runs, coverage,
  the order of post); *Steps and tips* gives one tip per step; *Just the
  checklist* one line. The default follows experience.
- **Paced to their time**: effort scales with team (alone ×1.3, crew ×0.8)
  and experience (first ×1.3, seasoned ×0.8); "This week" fills their hours;
  the header says what's left ("about 146 hours — about 4 months at 8h a
  week"). A solo filmmaker gets no crew or table-read steps; only a real crew
  locks a shooting script.
- **Structure-aware**: the outline step speaks the brief's story structure
  (Save the Cat beats, the story circle, TV acts, a documentary arc…).
- **Role-aware on the crew**: an actor gets "Know your scenes" and "Learn
  your lines"; a DP "Walk the shot list"; everyone "Check your call sheet"
  and "Sign your paperwork" (department from their craft on the project).
- /welcome also asks where a new project is (an idea … getting it out
  there) and starts it in that phase.
- Storage: `profiles.ui_prefs.guide` (validated by `set_my_ui_prefs`) and
  `guide_progress` (per person and project: workflow, ticked steps, hidden —
  own rows only, on projects they can open).

## Earlier — The landing page counts only real work

Migration `20260929010000_sample_data.sql` — applied to production; PR #85 merged.

- The landing page already ran on real data (platform totals, open jobs,
  published work — no invented testimonials, stats or pricing). But the demo
  world's sample people and projects are real rows, so they counted too and
  their casting calls reached everyone's Jobs board. Now `profiles.is_sample`
  and `projects.is_sample` mark them (the demo seed sets both), and public
  surfaces leave them out: platform totals (`get_platform_stats`), recent
  work (`get_recent_work`), the showcase, the crew directory and people
  search. Sample jobs are listed only for the people inside that production
  (`internal.job_listed` in the jobs policy); nobody flags or unflags
  themselves (`profiles_guard`).

## Earlier — The Lounge: unread, pinned, edited, searchable

Migration `20260929000000_lounge.sql` — applied to production; PR #84 merged.

- **Unread**: channels with news are bold with a count, and so are crew with
  unread direct messages; the pill shows the total. Opening a channel (or a
  conversation) marks it read, and it stays read as messages arrive while
  it's open. Counts refresh live (`lounge_reads`, `lounge_unread()`).
- **Pinned**: whoever runs a channel pins a message (either person can in a
  DM); pinned messages carry a PINNED mark and are listed under **Pinned**
  in the channel header, one click away.
- **Edited**: you can reword your own message (Enter saves, Esc cancels); it
  reads "(edited)". Nothing else about a message can be changed.
- **Search**: across everything you can read or within the channel; word
  starts match ("warm lay"); a result opens its channel — in another
  production if need be — or the conversation, and scrolls to the message.

## Earlier — A demo world to play in

`scripts/demo/` seeds an account with the whole pipeline (`npm run demo:sql -- <email> [tz] > demo.sql`, then run it as the database owner; `--portable` leaves the email out and reads `set demo.owner = '…'`). Seeded into the owner's account in production (its own projects untouched); PR #83 merged:

- **Salt Lines** (short, an idea: logline, two answers, two references) ·
  **The Quiet Hours** (feature, development done: draft, characters, beats,
  mood board) · **Night Shift at the Lantern** (short, pre-production: crew,
  casting, shots, breakdown, locations, money, call sheets — night one issued
  — paperwork, an open casting call with an applicant) · **Paper Moons**
  (music video shooting *now*: yesterday wrapped with a set log, today
  rolling, timesheets) · **Ashfall** (post: cuts, open notes, the pipeline
  half done) · **Harbor Lights** (delivered: link-shared, festivals,
  campaigns, portfolio) · **Late Checkout** (podcast) · **Wolf Moon**
  (archived) · **Undertow** (someone else's film where the account is cast:
  tomorrow's call sheet, a release to sign, an application pending).
- Sample people are password-less accounts on `demo.misfitscavern.invalid`.
  Re-running replaces the demo projects with fresh ones (dates relative to
  the run; "today" is today in the account's time zone).
- Fix: the projects board no longer counts down to a delivered project's end date.

## Earlier — Paperwork: permits, insurance, releases, contracts

Migration `20260928100000_documents.sql` — applied to production; PR #82 merged.

- **Studio › Production › Paperwork** (the Crew tool): every document the
  production keeps — permits, insurance, releases, contracts, other — each
  with its state in its own words (permit Applied for / Granted, release
  Sent / Signed, insurance Quoted / Active), who or what it's about (a crew
  member, a location, a vendor, another party), an expiry ("Active ·
  expires in 9d", "Expired 3d ago"), and a private file (PDF or image, 20 MB).
- **Still needed**, read from the production: insurance once there's a crew
  or a location, a permit for each location that needs one, a release for
  everyone cast, a deal memo for the rest of the crew — one click adds it
  (`lib/studio/documents.ts`, unit-tested).
- **A permit on file moves its location along**: pending → the location's
  permit reads Applied, done → Granted, so Readiness unblocks the scene.
- Crew see only "Your paperwork": the documents naming them and their files.

## Earlier — Money: spend, vendors, timesheets

Migration `20260928090000_money.sql` — applied to production; PR #81 merged.

- **Studio › Production › Money** (the Budget tool): planned / committed /
  paid / left in total and per budget line ("$600 over" in red); spend
  lines — committed (a purchase order is out, with its PO number) or paid —
  against a budget line and a vendor (added inline); timesheets.
- **Paid spend keeps the budget line's actual in step** (trigger), so the
  project page's budget agrees; it links to Studio › Money.
- **Timesheets**: everyone on the production logs their own hours per day;
  the owner and leads approve (setting the $/h rate) or reject — approved
  hours × rate count as paid labour. Approved hours are settled for the crew;
  an owner's correction sends them back for approval.
- Spend and vendors are visible only to those who shape the project; crew
  see and log only their own hours. Sums in `lib/studio/money.ts`.

## Earlier — Locations as records

Migration `20260928080000_locations.sql` — applied to production; PR #79 merged.

- **Studio › Production › Locations**: every location the script names
  (INT. HARBOR - NIGHT → HARBOR), busiest first, with its scenes, shoot days,
  exterior/night — and a record the production fills in: status (scouting →
  on hold → confirmed), permit (not checked / not needed / needed / applied
  / granted), address (with a map link), contact, cost, notes. Locations the
  script doesn't name yet can be added. "2 of 5 locked down".
- `project_locations` is keyed by the heading's name (upper case), so scenes
  link through the script with nothing to maintain; RLS as call sheets.
- **Readiness** gains a Location check: a scene is blocked until its location
  is confirmed with any permit it needs granted ("HARBOR permit pending");
  "What unblocks the most" says "Lock down CAVE, RIDGE".
- **Call sheets** offer the day's location address: "CAVE is at 1 Cave Rd.
  Use this address".

## Earlier — The hiring loop

Migration `20260928070000_hiring_loop.sql` — applied to production; PR #79 merged.

- **Casting calls**: the Casting board's open role → "Post a casting call"
  opens Jobs with the post written from the script (scenes, shoot days) and
  `jobs.character_name` set. Cards and the job page say "Casting call · the
  role of Maya".
- **Apply from the card**: Apply opens a note to the poster inline; the card
  then reads "Applied · pending/accepted". My Jobs lists what you applied to
  with its status (applicants can still read a posting after it closes).
- **Accept in one step** (`respond_to_application`): status, the crew (craft =
  the job's role; someone already on the crew keeps their role — the old
  client upsert demoted leads), the casting for a casting call, "Close the
  posting when I accept someone", and the applicant told ("You're cast as
  Maya in Tidewater.", linking to the project).
- **Fix**: anyone could link a posting to any project; now only people who
  can shape the project (owner, leads, contributors) can.

## Earlier — Call sheets reach the crew

Migration `20260928060000_call_sheets_issue.sql` — applied to production (pg_cron enabled, job scheduled); PR #78 merged.

- **Issue, then revise**: a call sheet is a live draft until the owner or a
  lead issues it (Studio › Schedule › a day › "Issue to the crew", with an
  optional note). Later edits show "Changed since v1: location, 1 call" and
  go out as "Issue revision (v2)". `issue_call_sheet()` stamps the version
  and a snapshot of what went out (`call_sheets.issued`).
- **Everyone gets their own call**: a notification per person — "Your call
  07:00 as MAYA. At 40 Pier St." — and on a revision what changed for them
  ("Changed: location, your call 06:30 → 07:00."). Cast get the call of the
  role they're cast in (`character_castings`).
- **The crew view** `/call/[id]` (where the notification lands): their call
  first, "Got it" to confirm the version (`ack_call_sheet`,
  `call_sheet_acks`), the day's facts with a map link, scenes, everyone's
  calls; prints clean. Studio shows "Confirmed v2: 3 of 5" live.
- **Reminders**: pg_cron runs `send_call_sheet_reminders()` hourly; each
  issued sheet reminds everyone once from the day before its date (UTC).
- Snapshot logic mirrored client-side in `lib/studio/call-sheet.ts`.

## Earlier — Onboarding, the projects board, empty states that lead somewhere

Migration `20260928050000_onboarding.sql` — applied to production; PR #77 merged.

- **`/welcome`** (a new account lands here after sign-up, email or OAuth):
  what you do (craft → `profiles.role`), what you came for (make something /
  find work → Jobs / meet filmmakers → Lounge / show my work → portfolio), and
  — to make something — title, format, logline and the format's first three
  development brief questions. The project opens where its first step is
  (`lib/onboarding.ts`, via the phase engine): with a logline, the script;
  without, the project page at the logline. The New Project modal does the
  same and links to the guided start.
- **The projects board**: search (title, logline, format, people), sort
  (recently active, newest, title, end date, furthest along), and each card
  shows its phase progress and next step ("Development · 1 of 5 done · Next:
  Start the script") from `projects_progress(ids)` — one call for every card.
  Owners **archive** a project (`projects.archived_at`): off the board and the
  Studio picker until restored from the Archived view. Board logic in
  `lib/os/board.ts` (unit-tested).
- **Empty states name the next step and link to it**: Studio crew (Recruit /
  Post a role), scenes with no headings (Write a scene), share (Open the
  Library), the crew directory (Recruit in Studio / Post a role / Clear
  filters), Jobs (filtered to nothing → Show every role), portfolio (Add your
  first piece), the Lounge (Open #start-here; who can post). Studio tabs can
  jump to each other in place (`useStudio().goTo`).

## Earlier — Phases v2: the suite grows with the production

Migration `20260928040000_phases_v2.sql` — applied to production; PR #76 merged.

- **The suite suggests the phase** the project's data says it has reached
  (`suggestPhase` in `lib/os/progress.ts`): the first shoot day has come,
  every scene is wrapped, the post pipeline or deliverables are done, the
  next phase's work has deliberately started (not scenes from writing or a
  dated call sheet), or this phase's milestones are all done. On the phase
  panel: "Looks like Production — your first shoot day has passed" with
  Move / Not yet (remembered per project and phase).
- **Tools arrive inside the editor and Studio**: new tools *Breakdown &
  readiness* and *Revisions* (pre-production; early once elements are tagged
  or a draft is locked). A development project's editor has no revision
  toggle, Lock Revision or Breakdown tab; Studio's Breakdown and Readiness
  views show the "opens in …" card. Personal scripts keep everything.
- **Show every tool** (Settings › Workspace): the account's choice to open
  everything in every project; per-project "Open all" stays.
- **One-line intros**: the first time you open a tool that arrived after the
  start — "New here: Schedule & call sheets. … It arrived with
  Pre-Production." — dismissed once, for good.
- `project_progress()` adds `shoot_start`, `shoot_end`, `breakdown_elements`,
  `revisions`; `profiles.ui_prefs` holds the choices (private, via RPCs).

## Earlier — ScriptOS reads the brief out of the screenplay

Migration `20260928030000_brief_detect.sql` — applied to production; PR #75 merged.

- The special-needs question is answered by the script before anyone ticks
  it: fights, weapons, vehicles, animals, children (a character intro with
  an age under 13), water/weather, crowds, night exteriors, blood and
  prosthetics, VFX — each with the scenes it's in.
- Until the question is answered, what the script shows drives roles and
  the breakdown ("Roles this project needs: Gaffer — because of night
  exteriors in the script (scene 1)"); after, it's a suggestion with a
  one-click Add, and the chips say "· script".

## Earlier — The project brief: the suite adapts to the project

Migration `20260928020000_project_brief.sql` — applied to production; PR #74 merged.

- **The brief** (project page, under the phase panel): what the project is,
  answered as choices phase by phase — genre, tone, target length, when it's
  set, goals, audience, structure; budget level, planned days, camera style,
  shooting on, locations, special needs; dailies; music, sound mix, frame,
  finishing; festivals, platforms, accessibility. Questions follow the
  format and earlier answers (festivals only if the goal includes them).
  Questions and options are data (`brief_questions`); each option says what
  it implies for the rest of the suite.
- **What moves it forward**: ranked, phase-aware — the script vs the target
  length, a festival short over 40 minutes, shooting days vs the budget's
  pace, roles the brief needs that nobody on the crew does (each with a
  "Post" link that opens Jobs with the post written from the project), empty
  breakdown categories the brief calls for, night exteriors without a gaffer,
  scenes without references, uncast characters, channels to open, a
  vertical cut for social, licensed music vs release.
- **Tools adapt**: Studio › Crew shows the roles/casting/night moves; the
  Breakdown shows categories to tag; the editor's Stats measure runtime
  against the brief's target; the Lounge offers the owner the channels the
  phase calls for (script-notes → above the line, legal → owners,
  production → below the line, dailies once the shoot starts, updates →
  public at delivery…, from `channel_presets`).
- Docs: `.cavern-intelligence/project-brief.md`.

## Earlier — The Lounge: who each channel is for, guides, the community

Migration `20260928010000_community.sql` — applied to production; PR #73 merged.

- **Who it’s for** (`channels.audience`, enforced by `internal.can_view_channel`).
  Project channels: *Whole team*, *Owners* (creator + leads), *Above the line*
  / *Below the line* (by the member's craft — `crafts.above_the_line`: Director,
  Producer, Writer, Story editor, Actor, Voice actor; owners see both),
  *Guests* (members added as viewers, plus owners) and *Public* (anyone signed
  in can read — a production's updates; listed under "Other productions").
  Community channels: *Everyone* or *Admins*. Chosen when creating a channel
  and changeable in Manage. "Private" stays an invite-only overlay.
- **Guides** — a channel type for FAQ, the start-here tour and tutorials. It
  reads as a document (each post a section, first line its heading); only
  whoever runs it writes (and can remove a section); no chat box for readers.
- **The community**: admins create and run site-wide channels (nobody could
  before). Starters: start-here, faq, tutorials (guides — empty until an
  admin writes them), announcements, general, craft-talk, crew-call,
  feedback, showcase, the-lounge (voice), admins. Existing ones kept.
- **Fixes**: a private community channel was visible to everyone signed in —
  now members (and admins) only. Messages can be removed by their author or
  whoever runs the channel (there was no delete policy).
- **Lounge refetch loop (live bug)**: the page reloaded messages and profiles
  in a tight loop for every signed-in user (an effect set the user object it
  depended on), eventually freezing the tab and hammering the DB. Fixed.

## Earlier — Credits & the press kit

Migration `20260928000000_credits.sql` — applied to production; PR #72 merged.

- Credits come from the work itself, never typed twice: projects someone
  created, the crew they were confirmed on (their craft) and the parts they
  were cast in.
- **Crew profiles** list them ("Salt (2026) — Gaffer · Plays MAYA"); on your
  own profile, **Add to portfolio** makes a portfolio entry linked back to the
  project (title, format, year, your credits).
- **Share page = press kit**: festival laurels ("Official selection" for
  accepted submissions) under the logline, and Cast & crew by department.
- Privacy: outsiders see a project in someone's credits only when it's
  public; teammates see their team's. The press kit only exists for
  link/public projects.

## Earlier — The writing loop

Migration `20260927110000_writing_loop.sql` — applied to production; PR #71 merged.

- The editor's daily goal and sprint were cosmetic (a goal of 1,000 fixed in
  code measured against the script's *total* size; the sprint couldn't be
  restarted without a reload; nothing was saved). Now:
- **Today**: words actually typed today (a paste or a loaded file doesn't
  count) against your own goal (click to change; saved to your profile).
- **Streak**: consecutive days you met your goal (each day judged by the goal
  you had that day), best streak, and the last four weeks as a grid.
- **Sprint**: your length (5–120 min), start / pause / reset, words this
  sprint (also in the header), logged when it ends.
- **Earned**: first goal, 7- and 30-day streaks, a 2,000-word day, 10
  sprints, 20,000 words — all derived from your real days.
- Saved a few seconds after typing pauses, every 20s, and when you leave.

## Earlier — On set

Migration `20260927100000_set_log.sql` — applied to production; PR #71 merged.

- **Studio › Production › On set** — the production phase finally has its
  tool. It opens on today's call sheet (else the next day): location, planned
  call and wrap, and your own call time. The crew stamp the day's clock with
  one tap each (crew call, rolling, lunch, back in, wrap — tap to correct),
  and see time on set and time to (or past) the planned wrap.
- The day's scenes with their shots as big Got / Drop buttons; the first shot
  got starts the scene; "Wrap scene" wraps it — the same status the
  stripboard, readiness and milestones use. Meters for scenes, pages, shots.
- Continuity per scene: notes with shot, take and a photo from the phone's
  camera (saved to the library's "Continuity" board). Day notes and the day's
  log. All live for everyone on the project.
- `set_log` (one row per event), composite FKs to the project, only
  time/words editable (author or owner), realtime. Also in split screen.

## Earlier — Real data, not presets

Migration `20260927090000_campaigns.sql` — applied to production; PR #70 merged.

- **Home**: the invented previews are gone (the fake crew chat, asset file
  names and screenplay). Signed-in tiles show your latest script, media and
  channel messages; with nothing to show — or signed out — they show the shape
  of the thing and say what will appear. The Portfolio tile shows the latest
  published works. The ticker is live public activity (`lib/home/ticker.ts`):
  who's hiring, what was just published, platform totals — hidden when there
  is nothing real. Platform stats load for visitors too.
- **Promos**: no preset platform list. Name any platform; the form suggests
  the ones your team has used (most used first). Campaigns move through
  Drafting / Live / Wrapped, spend is editable, and "Where the budget goes"
  compares spend to budget per platform. DB: status CHECK, platform/title
  bounds, non-negative money, no default platform.
- **Soundtrack › Moods** are read from the project's script
  (`lib/spotify/moods.ts`): each scene's strongest mood from what happens in
  it (else its time of day), grouped with their scenes; each opens a Spotify
  search. Replaces a fixed list of 11 moods.
- **Audio widget (free mode)**: plays the project's Spotify references and
  your own playlists (`me/playlists`; new connections also grant
  `playlist-read-private`) instead of four hardcoded playlist ids.

## Earlier — Cut notes on script lines

Migration `20260927080000_cut_note_lines.sql` — applied to production; PR #69 merged.

- Studio › Post › Cut review: the **script beside the cut**. The scene on
  screen follows playback: scenes are laid along the cut by their length
  (table-read time, else page length) and pinned by the notes already made,
  so the more you note, the better it tracks. A scene strip jumps anywhere.
  Click a line to pin the next note to it; a note without a line is tied to
  the scene shown. The scene dropdown is gone.
- `post_notes.line_offset` / `line_text`: the line relative to its scene's
  heading, and its text then, so edits elsewhere don't move it and edits
  inside the scene re-find it (`lib/studio/cutlines.ts`).
- The editor shows cut notes **in the script's margin** on their line (live),
  resolvable there, each linking to its moment in the cut
  (`/studio?tab=post&project=&cut=&t=` seeks when the player can). "In
  script" on a note opens the editor (or the other split pane) on the line.

## Earlier — Table read & runtime

Migration `20260927070000_table_read.sql` — applied to production; PR #68 merged.

- Page count and runtime are measured like the industry does
  (`lib/scriptos/timing.ts`): 55 printed lines a page, each element wrapped at
  its own width (dialogue narrow, action wide), notes/sections don't print,
  about a minute a page. Replaces the word-count guesses (words ÷ 185 pages,
  × 0.8 minutes, words ÷ 190 eighths) in the editor and the scene sync.
- The table read now **times each scene** it reads in full (from its heading,
  pauses excluded) and saves it (`scenes.read_seconds`/`read_at`; personal
  scripts keep it on the device). Read scenes count at their read time; the
  rest are scaled by how the read ones compared to estimate (clamped).
- Editor › Stats › **Runtime**: total, pacing strip (read scenes green), per
  scene length in eighths / estimate / read / runtime, jump to a scene or
  table-read from it; **Who speaks**: speeches, words, scenes, talk time.

## Earlier — Shot designer

Migration `20260927060000_shot_designer.sql` — applied to production; PR #67 merged.

- Studio › Scenes: each scene's shots are a **storyboard** (`components/studio/shots`).
  Each card is drawn by its framing (`FramingDiagram`, `lib/studio/framing.ts`:
  a window onto a figure per size — EWS…ECU, OTS, POV, 2S, Insert; Dutch tilts
  it, overhead looks down) or its storyboard frame from the library
  (`shots.frame_media_id`, same-project composite FK, cleared if the image is
  deleted). The camera is set on a visual picker: framing swatches, angle,
  move, lens. Drag or arrow buttons reorder (`reorderShots`). Shots made from a
  "Shot" margin note show the script line and open the scene in the script.
- Camera fields are bounded in the DB. The shared Studio modal (and the camera
  dialog) now sit above the Studio header and the taskbar (they were covered).

## Earlier — Split screen

PR #66 merged. No migrations.

- **`/split`**: any two surfaces side by side — the script beside Scenes,
  Readiness beside the script, the breakdown beside the schedule… Each pane is
  the real page in a same-origin frame (full features), without the suite's
  chrome. Resizable (drag, or arrow keys on the divider; double-click / Enter
  resets), side by side or stacked (stacked on phones), swap, per-pane surface
  menu, open a pane full screen or close it. Layout lives in the URL and on
  the device.
- **Linked panes**: the script's caret scene lights up in Scenes and opens in
  Readiness; "In script" on a scene card (and "Open in script" in Readiness)
  moves the script to that scene. Outside a split, those go to
  `/editor?script=…&scene=…`, which the editor now honours.
- Open it with Ctrl+\ (⌘\), the taskbar's split button, or ⌘K → Split screen.
- Security: only this site may frame its pages (`frame-ancestors 'self'`,
  `X-Frame-Options`) — none existed before; share pages stay embeddable.

## Earlier — Scene readiness

Migration `20260927050000_readiness.sql` — applied to production; PR #65 merged.

- **Studio › Production › Readiness**: every scene against what it needs to
  shoot — cast, breakdown (tagged + all ready), shots, a dated shoot day,
  references (optional) — computed from the data (`lib/studio/readiness.ts`),
  grouped by shoot day, next day to prepare, "what unblocks the most", each
  blocker linked to its fix. Live: `character_castings` joins Realtime.
- `studio_boards` / `studio_assets` dropped (owner approved; the two rows were
  external links on a board with no project — recorded in PR #65's body).
- Next (user-approved list): split screen (editor ↔ Studio, any pair, linked),
  shot designer, table read + runtime, cut notes on script lines, rest of the
  hardcoded sweep, ecosystem design from the dream users.

## Earlier — The breakdown remembers

Migration `20260927040000_breakdown_memory.sql` — applied to production; PR #64 merged.

- `breakdown_memory()`: what you tagged in your other projects. The editor's
  suggestions now include things you've tagged before when a scene names them
  (in any case, plurals and possessives too) — "you've tagged it before" — and
  a CAPITALISED word is filed where you filed it last time, not where the
  parser's fixed word list guesses. Words inside an offered name aren't
  offered again alone ("TRENCH COAT" → one suggestion).
- `scenes.elements` dropped; `sync_script_scenes` no longer stores the
  parser's guesses (nothing read them since the breakdown tables).

## Earlier — Project formats as data

Migration `20260927030000_project_formats.sql` — applied to production
(fingerprint matched on all 12 categories, no project's `updated_at` moved);
PR #63 merged.

- `project_formats` (10 formats, admin-extendable) replaces four lists that
  disagreed: the new-project modal's six types, `lib/projectTypes.ts` phase
  templates (deleted), the phase label overrides in `lib/os/phases.ts`, the
  engine's hardcoded Podcast/Documentary/Commercial milestone skips — and the
  portfolio's categories. `projects.project_type` / `portfolio_projects.category`
  reference it (renames cascade).
- `project_progress()` returns the format's rules (`format`); `computeProgress`
  reads them, so a new format (e.g. a stage show with "Rehearsals" and
  "Opening night") works without a code change.
- `FormatPicker`: format cards with the selected format's journey (its phases
  and starting script format). Used when starting a project and — new — from
  the phase panel, where the owner can change a project's format.
- Also: shared `Textarea` label is a real `<label>`; floating labels use the
  readable accent; new-project modal passes axe (now checked in CI).

## Earlier — One crafts list

Migration `20260927020000_crafts.sql` — applied to production; PR #62 merged.

- `crafts` (49 crafts in 12 departments, admin-extendable) replaces the three
  disagreeing hardcoded lists (Jobs, profile editor, Crew directory).
  `profiles.role` / `jobs.role` reference it (renames cascade); legacy
  `creator`/`admin` profile values cleared; free-text mapped (Cinematographer →
  Director of photography, Sound Designer → Sound designer…).
- `project_crew.craft` added; `role` is now only the permission level
  (`lead`/`contributor`/`viewer`). Hiring from a job keeps the job's craft
  (it used to become "contributor"). Budget lines posted as jobs pick the
  closest craft (`suggestCraft`).
- `CraftPicker`: searchable, department-grouped popover (no 49-option select).
  Jobs filter lists only crafts that have postings.
- Editor fixed-height shell (the page scrolled when the breakdown panel grew,
  pushing the script under the header); tag bar laid out in columns.

## Latest Session — Phase engine + the breakdown, in the script

Branch: `claude/state-assessment-testing-r0tf3y` (PR #60). Migrations
`20260927000000_project_progress.sql` and `20260927010000_breakdown.sql` are
**not yet in production** — apply both before merging.

- **Phase engine** (`lib/os/progress.ts`, `project_progress()` RPC): milestones
  read from project data, tools unlock by phase or early once their work
  starts, owner moves phases, unlock reveal, logline editor, Studio tabs gated
  with "Open it now".
- **Breakdown as data** (replaces guessed `scenes.elements` + hardcoded rates):
  per-project `breakdown_categories` (seeded defaults, editable), one
  `breakdown_elements` row per thing (status, cost, owner, notes),
  `scene_elements` tags, `breakdown_dismissals`; `tag_scene_element()` finds or
  creates. Parser guesses are only *suggestions* (`lib/breakdown`).
- **Editor tag mode** (Ctrl+Shift+B): tagged elements highlighted in category
  colour, suggestions underlined; select words → floating tag bar (Alt+1–9);
  Breakdown tab: scene tags, suggestions, quick tag, element card (status,
  cost, owner, notes, scenes).
- Both migrations are **applied to production** (fingerprint matches on all
  12 categories); PR #60 merged.

## Latest Session — The breakdown drives the Studio

Branch: `claude/state-assessment-testing-r0tf3y`. No migrations.

- **Studio › Production › Breakdown**: by category / by scene (breakdown
  sheets), status filters, search, element card; **Categories & rates**
  (names, colours, order, unit costs); **Push to budget**
  (`Breakdown · <category>` lines); printable breakdown sheets.
- **Stripboard** replaces the day-number inputs: drag strips between days
  (or Alt+←/→), pages vs the owner-set day length, company-move warnings,
  cast per day, call-sheet dates, status dots, Day out of days, auto-schedule
  at the day length.
- Removed: `lib/scriptos/breakdown.ts` + `lib/supabase/breakdown.ts`
  (count × hardcoded rate, cast × $500, pages × $200), the old
  `ProductionBoards` stripboard, the schedule's guessed-element chips. The
  project page's budget now updates from the breakdown.
- Next: `scenes.elements` (parser guesses still stored by the scene sync) can
  be dropped; roles/departments taxonomy shared by Jobs, profiles and Crew;
  project types/phases as data.

## Latest Session — Post-production

Branch: `claude/state-assessment-testing-r0tf3y`. Migration
`20260926050000_post_production.sql` (not yet in production). Audit parts 1
and 2 are merged and applied; production matches `main` on every fingerprint
category.

- **Studio › Post**: cut review (link or library video; timecoded notes with
  department + scene, resolve/reopen, click-to-seek; "Now" from YouTube,
  Vimeo and library players) and the post pipeline + deliverables (status,
  due, owner; standard set on one click). Scene cards show open post notes.
- Also in part 2 (merged): Spotify sign-in hardening (OAuth state, crypto
  PKCE, tokens tied to the app user), live mood searches, admin analytics
  platform-wide, portfolio media/players for YouTube/Vimeo/Drive, custom
  avatars load.

Accessibility: every page passes WCAG 2.2 A/AA (axe-core) signed out, signed in,
admin and mobile — from ~800 violations to 0 — and CI now enforces it
(`e2e/accessibility.spec.ts`; rules in `design-tokens.md`).

Queued (user):
the phase-unlocked "Lego" ecosystem — design from the suite's dream users
(writers, directors, producers, crew, editors, composers, the community)
before building.

## Latest Session — Audit, part 2: production records that were never saved

Branch: `claude/state-assessment-testing-r0tf3y`. Verified: 106 integration
tests, 171 unit tests, tsc/lint/build, Studio journey + screenshots of the
new flows against the local stack. Migration `20260926040000` is **not yet
applied to production** (part 1, `20260926030000`, is applied and production
matches `main` on every fingerprint category).

- **Margin notes route to real work** (`add_script_annotation`, one
  transaction): Shot → numbered shot on that scene, Beat → beat board,
  To-do → project task. Labels say where each goes.
- **Shot list** per scene in Studio › Scenes (size, description, status),
  live; shots are pinned to their scene's project.
- **Editor stash persists** (`script_stash`, access follows the script,
  live); `scripts.stash_items` dropped.
- **Call sheets are saved**: date, calls, wrap, address, weather, notes,
  per-person call times; printout uses them (and names crew correctly).
- **Tasks** get assignee (notified) + due date.
- **Reduce motion** applies app-wide (framer-motion too).
- Profile "open script" opens that script.

Next: Spotify rebuild (server-side tokens; live mood search instead of
unverifiable editorial playlist ids, one of which was duplicated);
post-production module; integrations; design/motion pass.
`studio_boards`/`studio_assets` (2 orphan rows) still to drop.

## Latest Session — Suite audit: privacy, open doors, fake UI

Branch: `claude/state-assessment-testing-r0tf3y`. Verified: 94 integration
tests (personas), 169 unit tests, tsc/lint/build, Studio journey in a real
browser against the local stack. Migration `20260926030000` is **not yet
applied to production** — apply it right after the code deploys (the old
code selects `profiles.*`, which the migration forbids).

Fixed (security):
- `is_admin` self-grant (migration `20260926020000`, applied; admins reset).
- "Private" wasn't private for crew on older tables; crew lists were empty
  for non-owners (they only saw their own row).
- Notifications forgeable (any user → any user, any link).
- Project soundtrack notes, `script_notes` and private profile fields
  (admin flag, notification prefs, Discord id) readable by everyone.
- Project script access outlived crew membership (via `last_edited_by`);
  anyone could add scripts to any project; shared scripts' characters
  writable by everyone; audit log forgeable; any user could upload anything
  to four public buckets; outsiders could react to any channel message.

Fixed (truth): project cards (fabricated deadline/team/progress), project
hub (phase-derived "% complete", empty team, decorative previews), Lounge
"crew" (first 20 site profiles), Lounge chat not live, production feed read
a table nothing writes; hub/settings saves that ignored errors now roll back;
crew no longer see owner-only controls; one budget estimator.

Next (audit list): reduce-motion everywhere; annotations "routes to" wired
to real destinations (shot list, beats, tasks); call sheets persisted;
editor stash persisted; profile "open script" link; soundtrack duplicate
playlists; task assignee/due date; post-production module; integrations;
design/motion pass. `studio_boards`/`studio_assets` still to drop.

## Latest Session — The Studio, rebuilt: one library, scenes that follow the script, share links

Branch: `claude/state-assessment-testing-r0tf3y`. Verified: 68 integration
tests (personas, storage, realtime), 167 unit tests, tsc/lint/build, and the
Studio journey in a real browser against a local stack (also in CI).

- **One project library** (`media`, private `project-media` bucket) replaces
  three disconnected systems (`concept_assets`, `project_assets`,
  owner-only `studio_assets`). Upload files or add links (YouTube/Vimeo embed),
  Openverse search, boards, filters, detail view. Shared with crew, live.
- **Scenes follow the screenplay** (`scenes.script_id`, `sync_script_scenes`):
  ids stay stable through rewrites, so references, notes, colours, shoot days
  survive edits. Scene notes/colours moved from device-only localStorage into
  the DB (one-time migration of existing device notes).
- **References everywhere**: Studio → Scenes, and the editor's new **Refs** tab
  (current scene's media, add/upload on the spot, note, colour).
- **Share & pitch**: visibility (Private/Team/Link/Public), copy link,
  per-item publish (owner only), server-rendered lookbook with link previews,
  `/m/<id>` permalinks, Showcase lists Public projects' published media.
- **Studio rebuilt** on a typed provider + CSS module (the 90-field `any`
  context is gone); Production (story, schedule, cast & crew), Promos, Pitch
  ported to the new data.
- **Realtime publication** now includes the tables the app live-syncs
  (projects, crew, budget, timeline, beats, campaigns, notifications,
  activity, scenes, media, links) — before, those subscriptions never fired.

Bugs found and fixed on the way: activity feed readable by every signed-in user
(beat titles, scene headings — now scoped per project, backfilled);
`scenes.time_of_day` rejected CONTINUOUS/LATER headings (whole-script imports
failed); editor opened the server copy of a project script over unsynced local
edits; "platform stats" were per-user RLS counts; `in-production` projects
showed as Development; `next/image` on arbitrary hosts crashed public portfolio
pages with YouTube or external images; "Public" promised discovery that didn't
exist (now true via the Showcase).

Removed: "Push beat to ScriptOS" (created a separate script per beat; a safe
append needs server-side merge with unsynced editor edits — follow-up).

Open: crew can still read child tables of *private* projects on older tables
(they use `is_project_member`, not `can_access_project`); `studio_boards`/
`studio_assets` (2 orphan rows) to drop; post-production workflow; Spotify /
Pinterest / YouTube integrations; design & motion pass.

## Latest Session — Foundation: migrations as truth, drift gate, real-DB persona tests

Branch: `claude/state-assessment-testing-r0tf3y`. Verified: CI `database` job
sequence from a clean stack (drift ✓, types ✓, **18 integration tests** ✓),
tsc/lint/133 unit tests/build ✓.

- **`supabase/migrations/` is now the schema source of truth.**
  `20260926000000_baseline.sql` reconstructs production object-by-object from
  the live catalog; proven identical to production across 14 object categories
  (1,049 objects: columns, constraints, indexes, RLS, 129 policies, 16 function
  bodies, grants, triggers, views, buckets, realtime). Root `supabase-*.sql`
  files (drifted) are deleted; docs rewritten (`database-and-security.md` §3).
- **Drift gate:** `supabase/fingerprint.sql` + `scripts/db-drift.mjs` +
  committed `supabase/schema.fingerprint`. `npm run db:drift` fails CI if the
  migrations don't build exactly the snapshot; `--target` checks a deployed DB
  (`.github/workflows/production-drift.yml`, needs `PRODUCTION_DB_URL` secret).
- **Generated types are gated:** `npm run db:types` (pinned CLI + prettier,
  deterministic); CI fails if `database.types.ts` is stale. Regeneration removed
  three `as any` casts and caught one real null-into-NOT-NULL write.
- **Real-DB integration tests** (`tests/integration/`, `npm run test:integration`):
  Sam/Jordan/Riley/anon as real accounts through PostgREST + RLS. Covers project
  visibility + share links, script content + metadata access, signup → profile.
  Verified they fail when the old link-leak policy is reintroduced.
- **Production bug found + fixed (migration `20260926000100`):**
  `internal.can_access_script` called non-existent `public.is_project_*`, so
  every title-page / character-bible / revision read or write failed for all
  users. Test fails before, passes after. **Must be applied to production.**

Found, not yet fixed (next): realtime publication only covers chat/presence/
collab — the app's project & notification live-sync subscriptions can never
fire; `scripts.stash_items` exists but the editor stash is memory-only; scene
notes/colours are device-only localStorage; 112 direct DB calls in UI files.

## Latest Session — Sign-in persistence + no-silent-data-loss saves

Branch: `claude/state-assessment-testing-r0tf3y`. Verified: **133 tests pass**
(8 new), tsc/lint/build green, 20/20 CI smoke specs; real-browser journey on
the build: sign in → all 11 apps stay signed in → create project → Studio →
write in editor → reload → text and project present (confirmed in the DB).

Production (pre-fix) reproduction: sign-in left no session cookie and every
app bounced to /auth. Fixes:
- **Boot adopts the local session instantly** (`bootOS` → `getSession()` then
  `osAdoptSession`); `getUser()` validates in the background and signs out only
  on an explicit 401/403. Sign-in/up no longer block on profile + projects +
  sync (`osAdoptSession`) — previously any slowness stranded the user on /auth.
- **Auth form can't leak credentials**: `method="post"` + submit disabled until
  hydrated (pre-hydration native submit put the password in the URL).
- **Service worker v2**: no homepage fallback for failed navigations (it
  rewrote the URL to "/"), never caches redirects, purges v1 caches.
- `useOSGate` keeps `?redirect=`; nav hides Sign In/Out while identity loads.
- **Editor data loss fixed** (`lib/scriptos/storage.ts`): load prefers unsynced
  local edits over the stale server copy; failed saves retry on a timer (not
  only on `online`); sync no longer clobbers text typed mid-upload. Status bar
  shows "On device — syncing" instead of always "Saved"; one-time toast.
  Pinned by `storage.test.ts` (2 of 4 fail on the old code).
- Project creation uses the live session; activity logging is fire-and-forget
  (it blocked navigation to Studio when slow).

## Latest Session — Live assessment + fixes for the blocking bugs

Branch: `claude/state-assessment-testing-r0tf3y`. Report:
`docs/STATE_ASSESSMENT_2026-09.md`. Verified: **123 tests pass** (5 new),
tsc/lint/build green, 20/20 CI smoke specs pass locally.

- **Identity race fixed at the source** (`lib/os/boot.ts`): `getUser()` is
  bounded (8 s, then local session) and a profile-read failure retries, then
  falls back to a minimal identity. A valid session can no longer resolve to
  `anon`, which was what made signed-in users look signed out and the editor
  drop writes. `lib/os/boot.test.ts` pins it (3 of 5 fail on the old code).
- Editor toasts if it cannot open a script instead of failing silently;
  `/projects` no longer gives up on identity after 12 s.
- `/showcase` crash fixed: 3D gallery (R3F v8, incompatible with Next 15's
  React 19) replaced with a 2D grid; `three`/fiber/drei removed.
- **Visibility migration corrected and APPLIED to prod** (`project_visibility_and_share_links`):
  private = owner only; no anon row access; share links resolve via
  `get_shared_project(token)`. Persona SQL (owner/crew/outsider/anon) verified.
- Spotify `.maybeSingle()` (no more 406 per page); browser network errors map
  to "Unable to connect"; `route-smoke` added to CI (stale `/settings` test fixed).

Still open: security advisors (incl. the intentional anon-executable
`get_shared_project`), public storage buckets, generated types not regenerated
for `visibility`/`share_token` (code casts), `sync-intel` broken by a missing
`.claude/skills/supabase` path.

## Latest Session — Project visibility model, global activity, parser consolidation

Branch: `chore/visibility-activity-consolidate`. Verified: **118 tests pass**;
`next build` green (zero warnings). No AI.

### 1. Project visibility (private / team / link / public)

`supabase-migration-project-visibility.sql` + schema + app:
- `projects.visibility` ('private' owner-only / 'team' crew (default) / 'link'
  anyone with the token / 'public' anyone) + `share_token` (backfilled).
- Level-aware RLS (private→owner only; team→members; link→anon with token;
  public→anon). `is_public` kept in sync for legacy readers.
- Hub header: owner-only visibility selector + "Copy link" when `link`, linking
  to a new **public** `/shared/[token]` route (read-only overview; scenes/budget/
  chat stay member-gated). Portfolio stays the manual pitch board as requested.
- **Action needed:** the migration must be applied on the live DB (this
  environment can't run DDL). The app casts the new columns until generated
  types are regenerated post-migration.

### 2. Activity logging is now global

`logActivity` wired at every meaningful mutation across the suite (previous
pass covered casting/beats/campaign/breakdown/scenes): crew invite, job opened,
asset uploaded, pitch board published — on top of projects/studio/jobs feeds.
The Studio Overview feed now reflects real work.

### 3. Consolidation — one parser, not two

`lib/scriptos/validator.ts` used a **second private parser**
(`lib/advanced-parser.ts`) that disagreed with what the editor renders, causing
phantom lint diagnostics. Rewrote its structure checks (scene density,
character-intro, monologue, Act-I pacing) on the shared parser's
scenes/characters (the same the editor and Studio use) and **deleted
`lib/advanced-parser.ts`**.

## Prior Session — Suite completeness: cross-tool sync, skeletons, dead code

Branch: `chore/suite-completeness`. Verified: **118 tests pass**; `next build`
green (zero warnings). Offline, no AI, no new deps.

Full sweep for "things connected in code but not in the product":

- **7 missing route skeletons added** — `studio` (the heaviest page), `jobs`,
  `crew`, `portfolio`, `soundtrack`, `settings`, `profile`. Previously only
  `projects`/`editor`/`lounge` had `loading.tsx`, so navigating into Studio (or
  any of the others) flashed blank instead of showing structure.
- **Casting → Jobs is now a real handoff.** Studio's casting board "Post to
  Jobs →" just linked to `/jobs`; it now passes `?title=&role=Actor`, which the
  Jobs page already supports (it auto-opens the post modal prefilled), and the
  job inherits `project_id` from the active project.
- **Activity feed actually fed.** The Studio Overview "Recent Activity" panel
  was fed by only 2 call sites (project create / phase move). Now logs:
  scene wrapped, scenes imported from screenplay, breakdown→budget synced, beat
  added, campaign launched, performer cast / casting reopened. Action strings
  read as verb phrases to match the feed's `{user} {action}` rendering.
- **Crew role changes now notify the member.** `updateCrewMemberRole` only wrote
  an admin audit-log row; the affected member was never told. Now sends a
  `crew` notification with a deep link to the project.
- **Removed dead + rule-breaking code:** `handleAddBeat` / `handleDeleteBeat` /
  `handleDeleteAsset` in `app/studio/page.tsx` were never passed into
  `StudioCtx` (unreachable), and `handleAddBeat` used native `prompt()` — an
  AGENTS.md violation. Deleted; the live paths are ProductionTab's inline beat
  form and AssetsTab's own delete. Dropped the now-unused
  `createProjectBeat`/`deleteProjectBeat` imports.

### Audit findings NOT fixed (need an owner decision)

1. **Portfolio "verified credits" is not implemented.** `studio-and-preproduction.md`
   claims public portfolios "pull direct production history from actual,
   completed Misfits Cavern projects, ensuring credentials are verified and
   authentic." Reality: `portfolio_projects` is a **manually assembled pitch
   board** (blocks added by hand). Auto-populating credits from a user's
   completed projects is a real feature, not a wiring fix — it needs a product
   decision (which projects count, what a "credit" shows, privacy of private
   projects).
2. **`logActivity` is still partial** — casting/beats/campaign/breakdown/scene
   are covered; asset uploads, crew invites, script revisions and portfolio
   publishes are not. Worth finishing in a follow-up.
3. **`lib/scriptos/schedule.ts` vs the inline scheduler** in `studio/page.tsx`
   remain two implementations (the lib one now also powers the Schedule tab's
   breakdown card). Consolidating them is a small follow-up.

## Prior Session — Deterministic analysis engine (the "neural-inspired" layer)

Branch: `chore/analyze-engine`. Verified: **118 tests pass** (4 new); `next build`
green (zero warnings). Offline, no AI, no new deps.

`lib/scriptos/analyze.ts` — `analyzeScript(parseResult)` returns, with the rule
that produced each result and a confidence (explainability is the point):

- **Entity disambiguation** — ALL-CAPS action tokens resolved to
  `character` (if a cast member — "BRICK" is a person, not a prop) /
  `vehicles` / `wardrobe` / `sfx` / `vfx` / `props`, with an extra suffix vocab
  (`PICKUP`, `BLAZER`, …). Fixes the "names tagged as props" noise.
- **Continuity flags** — duplicate scene headings (warn), silent characters
  (info), scenes with no established location (info).
- **Pacing** — scene count, est. runtime, dialogue ratio, avg scene words,
  time-of-day histogram.

Exposed `KNOWLEDGE` / `BREAKDOWN_STOPWORDS` from the parser so the analyzer
reasons over the same vocabulary. `lib/scriptos/analyze.test.ts` pins
disambiguation, explanation strings, flags, and pacing.

### The on-device neural upgrade (next, opt-in)

This is the *deterministic* floor. The true "neural" step is a lazy
`transformers.js` dynamic import (runs in-browser via WebGPU/ONNX — no server,
no egress, model cached by the service worker) doing NER / zero-shot
classification behind `analyzeScript`'s interface, with the deterministic engine
as the fallback. That's a dependency + ~100–400MB opt-in model download, so it
wants its own PR with a feature flag; wired so it can never regress the offline
path. UI wiring (surface the analysis in the Studio) is also the next slice.

## Prior Session — Script→suite bridge: real breakdown elements + budget core

Branch: `chore/suite-bridge`. Verified: **114 tests pass** (4 new); `next build`
green (zero warnings). No AI, no new dependencies, offline.

The bridge (screenplay → breakdown → scenes → budget → casting) was wired but
produced almost nothing: the parser's element tagger matched a tiny hardcoded
vocab, so `parseScript(...).scenes[].elements` came back `{}` on a real scene.

- **Deterministic element extraction** (`extractElementsFromAction`): reads the
  ALL-CAPS runs in *action* text — the industry convention for tagging
  production elements — skips stopwords and the scene's own character names,
  categorises with the existing dictionaries, and defaults unmatched items to
  the props bucket. Dialogue never feeds it. Wire into `extractScenes` (replaces
  `tagElements`).
- **Pure breakdown core** (`lib/scriptos/breakdown.ts`): `aggregateElements` +
  `computeBudgetLines` (count × per-category rate). `lib/supabase/breakdown.ts`
  is now a thin adapter over it (same exports, so callers are unchanged).
- **`analyzeCharacters`** now uses the parser's resolved `characterName`, so
  `@MAYA` and `STEEL (beer raised)` produce a clean character, not `@MAYA`.
- `lib/scriptos/breakdown.test.ts` pins: categorisation (GLOCK→props,
  TRENCHCOAT→wardrobe, GUNSHOT→sfx, SMOKE→vfx), name-leak rejection,
  aggregation, budget synthesis (count × rate + no phantom "Vehicles (0)" line),
  and the empty-script case.

## Prior Session — Offline foundation: PWA shell, delete tombstones, offline session

Branch: `chore/offline-foundation`. Verified: **110 tests pass**; `next build`
green (zero warnings). No AI, no new dependencies.

Closes the gap between "the parse/edit path is already network-free" and "the
app actually works offline":

- **PWA shell** — `public/sw.js` (network-first navigations with cache fallback,
  cache-first `/_next/static`, stale-while-revalidate images/fonts, cross-origin
  never intercepted), `public/manifest.webmanifest`, `public/icon.svg`,
  `components/ServiceWorkerRegister.tsx` (prod-only), and layout `manifest` /
  `themeColor` metadata. The app can now load and reopen offline after a first
  visit.
- **Delete tombstones** — `deleteScript` records the id locally and replays the
  server delete on the next `syncPendingScripts` (replayed first, so a delete
  wins over any queued upsert); `getAllScripts` filters tombstones. Deleting
  offline can no longer resurrect on reconnect, and deleted content doesn't
  linger on the server.
- **Offline session** — `boot.ts` now uses `getOfflineSafeUser()` (`getUser()`
  with a `getSession()` fallback, since the former is a network-validating call)
  and `resolveSessionUser` falls back to a **device-level cached profile**
  (`localStorage 'mc_offline_profile'`). A returning signed-in user boots as
  `authed` with no network instead of being bounced to `/auth`. `osHydrateSession`
  and `bootOS` both route through it.

Combined with the existing `syncPending` outbox in `saveScript`, the core write
loop is now: save locally first → sync when back online. The one thing still
needing a real-device check is an airplane-mode cold start through the full
journey (Playwright `context.setOffline(true)` is the natural harness for it).

## Prior Session — ScriptOS: Normalize formatting + canonical Fountain export

Branch: `chore/scriptos-normalize`. Verified: **110 tests pass**; `next build`
green (zero warnings). Offline, no AI.

- `exportScriptAsText(…, 'fountain')` now downloads a **canonically-formatted**
  Fountain document (parse → serialize) instead of a raw content dump; `.txt`
  stays the author's source verbatim.
- Added a **"Normalize formatting"** action to the editor's Export dropdown. It
  runs `canonicalizeFountain(content)`, commits a history entry first so it is a
  single undo away, and toasts when the document is already canonical. Exposed
  through `EditorCtx.handleNormalize`.

## Prior Session — Fountain serializer + round-trip proof (Stage 1 complete)

Branch: `chore/fountain-serializer`. Verified: **110 unit tests pass** (4 new
round-trip tests), `next build` green (zero warnings). Offline, no AI.

- `lib/scriptos/fountain-export.ts` — a real **Fountain writer**
  (`serializeLine` per element + `serializeFountain` + `canonicalizeFountain`),
  closing the "reader but not writer" gap. The old `exportScriptAsText(...,
  'fountain')` was a raw content dump; this is the canonicalizer that doubles as
  the auto-format engine.
- **Round-trip contract, proven by test:** `parse(serializeFountain(parse(x)))`
  loses nothing at the *structural* level — same element-type sequence, same
  scenes (+ scene numbers + cast lists), same named characters. Fixed a subtle
  slug bug the property caught (a `#1#` strip left a trailing space → double
  space before the scene number).
- Canonical emission per element: forced markers resolved to their standard
  form (`.slug`, `@character` → bare word, `> transition`, `> centered <`,
  `~lyric`, `= synopsis`, `# section`, `[[ note ]]`, `/* boneyard */`, `^`,
  `===`), and an ALL-CAPS action is emitted with `!` so it can never re-parse
  as a character cue.
- `canonicalizeFountain` is **idempotent** (fixed point) — normalizing twice
  changes nothing, which is the property that lets a future "Normalize" button
  be safe to press.

Still deferred (as flagged): emphasis rendering in the *write* surface (rich
text), and wiring `canonicalizeFountain` to a UI action / the Fountain export
path. The suite bridge (breakdown → schedule → budget) re-hydrates from the
now-correct scene/element data.

## Prior Session — Fountain conformance layer on the parser (Stage 1, offline, no AI)

Branch: `chore/fountain-conformance`. Verified: `next build` green (zero
warnings), **106 unit tests pass** (12 new Fountain conformance tests).

- Ran a Fountain torture-test through the real parser and fixed **15 concrete
  correctness defects**, all deterministic/offline. The big one: a character cue
  with an inline parenthetical — `STEEL (beer raised)` — was misread as `action`
  because `isCaps()` tested the *whole line* instead of the name, silently
  corrupting dialogue attribution **and** scene cast lists. Now: name-part
  evaluation, correct `characterName`, cast lists populated.
- Added a **spec layer (`preClassify`)** that resolves unambiguous Fountain
  syntax *before* the scored heuristic, so forced elements can't be overridden:
  forced scene heading (`.`), forced character (`@`), forced action (`!`),
  forced transition (`>`), centered (`> <`), lyrics (`~`), synopses (`=`),
  sections (`#`), page breaks (`===`), notes (`[[ ]]`), and **boneyard (`/* */`)**.
- Scene numbers `#1#` now extracted; forced-slug heading strips the leading `.`.
- Dual dialogue: the `^` caret is typed `dual` (not a bogus dialogue line) and
  marks both the preceding and following blocks `isDualDialogue`.
- Added `LineType` members: `note | lyric | section | synopsis | dual |
  pagebreak | boneyard`. Preview now renders them honestly (boneyard struck,
  notes muted, sections bold, centered/lyric/synopsis styled, `^` hidden,
  page break shown as a gap) — no raw `#`/`===`/`/*`/`^` markup in preview.
- Boneyard is **typed, not discarded** (lossless round-trip: every source line
  still maps to one parsed line); fountains that drop it are a *render/export*
  concern, which is the next increment (serializer).
- `lib/scriptos/fountain.test.ts` pins all of it (source-losslessness, scene
  numbers, forced markers, cast lists, dual dialogue, boneyard/notes/sections).

### What "comparable to Fountain" still needs (not done)

`emit.ts` (a real serializer — the Fountain export is still a raw dump) and the
round-trip property harness; emphasis-mark rendering in the *write* surface is
rich-text work and stays for later. Then the suite bridge (breakdown → schedule
→ budget) re-hydrates from the now-correct scene/element data.

## Prior Session — Auth journey tested live; post-login redirect + hydration race fixed

Branch: `chore/auth-journey-fix`. Verified: `next build` green (zero warnings),
94 unit tests pass, and a **live end-to-end run** against the real Supabase
project (3/3 passing).

### What was actually tested (not assumed)

Added `e2e/auth-journey.spec.ts` — opt-in (`E2E_LIVE_AUTH=1`) because it creates
real accounts. It drives the real form and the real backend. Findings:

- **Account creation works.** `/auth/v1/settings` reports
  `disable_signup: false`, `mailer_autoconfirm: true`; signup returns a session
  immediately, and the `on_auth_user_created` trigger creates the profile row
  (verified the new row, username taken from signup metadata).
- **RLS holds for a brand-new user**: 0 projects visible, and creating one
  returns 201 with default project settings.
- **All 10 authed surfaces opened for a fresh account** — `/projects`, `/studio`,
  `/editor`, `/lounge`, `/soundtrack`, `/portfolio`, `/crew`, `/jobs`,
  `/settings`, `/profile` (recorded in the run log; no surface bounced).
- **Schema reconciliation confirmed against live**: `script_annotations` exists,
  `scenes.elements` exists, `beats` + `marketing_campaigns` are gone.

### The real bug that was found and fixed

`middleware.ts` correctly sends gated visitors to `/auth?redirect=<path>`
(observed: `/auth?redirect=%2Fstudio`), but the auth page **ignored it** and did
`setTimeout(() => router.push('/projects'), 600)`. Two defects in one line:

1. Deep-linked users (e.g. opening `/studio` while logged out) were always
   dumped on `/projects` instead of their destination.
2. The blind 600 ms timer raced the async session resolution. `useOSGate()` on
   the destination reads the OS store, so if the store still said `anon` the
   page bounced straight back to `/auth` — and `/auth` had no "already signed
   in, move along" behaviour, so the user sat stranded on the sign-in form. That
   is the "sometimes looped" report.

Fixes:
- `osHydrateSession()` (`lib/os/boot.ts`, exported through `lib/os`) resolves
  profile + projects into the OS store. `osSignIn`/`osSignUp` now **await** it,
  so the store is authoritative before any navigation happens.
- `osSignUp` settles back to `anon` when signup returns no session (the
  email-confirmation path), instead of stranding the store in `resolving`.
- The auth page navigates on the store reporting `authed` — no timer — and
  honours `?redirect=` (same-origin absolute paths only; `//` and `/auth`
  rejected), so a signed-in visitor to `/auth` is also forwarded onward.
- Signup with confirmation enabled now keeps the user on `/auth` and tells them
  to confirm, rather than bouncing into a gated page.

### Open finding — `profiles.is_admin` is world-readable (needs a decision)

Reading `profiles` as a brand-new account returned **every** profile row,
including accounts with `is_admin: true`. `profiles` has
`SELECT USING (true)` (the public crew/showcase directory depends on that), but
`is_admin` leaks admin identity and enables user enumeration.

Not fixed here on purpose: a column-level `REVOKE SELECT (is_admin)` breaks the
five `select('*')` call sites — including `lib/os/boot.ts`, which drives
permissions — so the correct fix is either (a) `internal.is_admin(uid)` exposed
to the client plus explicit column lists everywhere, or (b) moving the flag to a
separate table readable only by admins/self. That is an RLS change with persona
testing, so it wants its own PR.

### Also

- Test accounts created by the verification were **deleted** afterwards
  (projects, then dependent rows — `scripts_last_edited_by_fkey` blocks the
  user delete — then the auth users). 0 probe accounts remain. Note: ~8 older
  `mctestuser*` / `logintest*` / `qa*` accounts from previous sessions are still
  in the project; they were left alone as they are not ours to judge.

## Prior Session — Scheduler wired into the UI, unused deps dropped

Branch: `chore/scheduler-and-deps`. Verified: `next build` green with **zero
lint warnings**, 94 unit tests pass.

- **`lib/scriptos/schedule.ts` is no longer dead code.** It was referenced only
  by its own test while the real auto-scheduler lived inline in
  `app/studio/page.tsx`. The Studio page now runs the tested
  `generateShootingSchedule` over the parsed screenplay and the Production →
  Schedule tab renders a **Script Breakdown** card from it: scene count,
  estimated runtime, unique locations, unique characters, word count, and the
  top location groups ranked by scene count with per-group minute estimates.
  Derived from what is *written*, so it is useful before anything is imported
  into the scene list. Added an exported `ShootingSchedule` type rather than
  threading `any` through `StudioCtx`.
- **Dropped the two unused dependencies**: `tailwind-merge` and `recharts`
  (zero references in app/lib/components/config). 39 packages removed.
- Fixed a `react-hooks/exhaustive-deps` warning introduced by the new effect
  (project id captured outside the effect, used as the dependency).

## Prior Session — Dead-code purge, zod validation layer, doc/schema reconciliation

Branch: `chore/production-hardening`. All verified: `tsc --noEmit` clean,
`npm run lint` clean, **94 unit tests pass** (was 63), `npm run build` green.

- **Cleaned a broken local environment first** (this had been silently blocking
  local verification): `node_modules` had a corrupt `@next/swc-win32-x64-msvc`
  binary and a missing `lucide-react` .d.ts, so `npm run build` failed locally
  even though CI was green. Full clean `npm ci` fixed it. `next.config.js` now
  pins `outputFileTracingRoot` so a stray `package-lock.json` above the repo
  can't be picked as the workspace root.
- **Deleted 23 verified-dead modules** (zero inbound references, checked by
  basename scan *and* import-graph scan): `lib/scriptos/{advanced-formatter,
  auto-save,editor-utils,export-pro,fountain-export,parser.worker,pdfGenerator}.ts`,
  `lib/{api-validation,network-retry,useScript,animations/variants}.ts`,
  `components/{AnimatedText,CrewManagementModal,LoungeDock,MagBtn,PageTransition,
  PhotoScatter,RoleBasedNav,NetworkStatus}.tsx`, `components/canvas/{CanvasPin,
  PannableCanvas}.tsx`, `components/editor/DiffModal.tsx` (restored — see below),
  `lib/hooks/useNetworkStatus.ts`. Dropped unused deps `tailwind-merge` +
  `recharts` — **not done yet, see "Not done" below.**
- **Revision "View" button was a native `alert()`** and `showDiff`/
  `diffRevisionId` in `app/editor/page.tsx` were dead, never-wired state — a
  half-implemented feature. Fixed properly: restored `DiffModal`, wired it to
  the revisions panel (`onViewRevision`), and removed the `alert()`. Zero
  native `alert()`/`confirm()` remain in the app (every `confirm(` left is the
  shared `useConfirm()` hook).
- **Zod (v4) implemented** as the single validation seam: new
  `lib/validation/index.ts` (schemas + `parseJsonBody`/`firstIssue`/`issueMap`,
  types derived with `z.infer`). Wired into all three API routes —
  `/api/discord/notify` (body), `/api/discord/test` (body), and
  `/api/references/search` (query) — and into the auth form (sign-in/sign-up).
  31 new unit tests cover the schemas, including lookalike-host webhook
  rejections. Replaced the hand-rolled `lib/api-validation.ts` (which was dead).
- **Security hardening found by that work:** `/api/discord/test` had **no auth
  and no rate limiting** even though `RETROSPECTIVE_2026-07.md` claimed it was
  fixed. Now requires a Bearer token + is rate limited (caller updated to send
  the token). `/api/references/search` is now rate limited too. `/api/discord/
  notify` re-validates the stored webhook URL before fetching it (SSRF guard)
  and no longer uses `!`-asserted env vars.
- **Schema reference reconciled** (`supabase-schema.sql`): helpers moved
  `public.*` → `internal.*` (matching live + all docs; `public.*` was dropped on
  live and caused the documented 42883 outage), added `CREATE SCHEMA internal`
  + REVOKE/GRANT, added the missing `script_annotations` table and
  `scenes.elements` column (both used by live app code but absent from the
  reference), and removed the two dead `beats`/`marketing_campaigns` tables.
  The previously **untracked** redesign migration is now committed as
  `supabase-migration-cavern-suite-redesign.sql` (was a schema-mirror gap).
- **Intelligence hub repaired**: restored the 8 `.cavern-intelligence/*.md` docs
  that `AGENTS.md`/`INDEX.md` referenced but PR #39 had deleted, and restored
  `scripts/sync-intel.js` + the `npm run sync-intel` script they instruct agents
  to run. Fixed real drift in the *new* docs: `conventions.md` pointed at the
  deleted `lib/permissions/` tree and claimed `strict: false` (it is `true`);
  `routing-and-surface.md` documented `AuthProvider`/`ProjectProvider` (the
  app mounts `OSProvider`) and listed chrome components that aren't mounted;
  `tools-and-access.md` described CI env as secrets (they're `vars.*`).
- Manifest regenerated: 201 tracked files.

### Not done in this session (needs owner or infra)

1. `tailwind-merge` + `recharts` are still in `package.json` (zero usages) —
   removal was deferred so this PR stays reviewable.
2. `lib/scriptos/schedule.ts` is referenced **only by its own test**; the real
   auto-scheduler lives inline in `app/studio/page.tsx`. Either wire the lib
   function into the UI or delete it — decided to leave for the owner.
3. Persona e2e in CI (Sam/Jordan/Riley) — needs a seeded Supabase test project
   (infra, flagged by both prior audits).
4. Production error sink (Sentry or similar) — needs a vendor choice.
5. Live-DB verification of the schema changes could **not** be run from this
   environment (no network access to `supabase.co`); the `internal.*` alignment
   is based on STATE.md history + `database-and-security.md` + `CLAW.md`.
   Worth one `list_tables` check.

## Prior Session — Harness access + intelligence hub rebuild

- **Committed Claude Code access config** (`.claude/settings.json`, was absent):
  `enableAllProjectMcpServers`; `allow` for safe dev/verify/git + read MCP tools;
  `ask` for consequential ops; `deny` on main-push / `.env*` / `sudo` / `rm -rf`.
  Per owner request, **`apply_migration` and `deploy_to_vercel` are now in
  `allow`** (no prompt) — the branch→PR→persona-test workflow is the safety net.
- **SessionStart hook** `.claude/hooks/session-bootstrap.sh` injects
  `AGENTS.md` + `STATE.md` every session (survives ephemeral containers).
- **Rebuilt `.cavern-intelligence/` into a full hub** — added `INDEX.md`
  (front door + read order), `tools-and-access.md` (MCP/permissions/skills/env),
  `routing-and-surface.md` (all 30 routes, gating tiers, providers, module
  ownership), `conventions.md` (data-access layer, toast/confirm, migrations,
  the "usually inline" patterns). Wired them into `AGENTS.md`'s Deep Context
  table; trimmed `CLAW.md`'s stale hard-coded state to defer to this file.
  Manifest regenerated → 266 tracked files.
- **CI blocker (unchanged, out of scope):** `next build` fails at
  `/api/discord/notify` because `NEXT_PUBLIC_SUPABASE_ANON_KEY` is blank in
  Actions secrets and the route eagerly builds a Supabase client. Fix = set the
  secret + lazy-init the client (the lazy-init already exists in PR #39). Not
  cherry-picked here per owner instruction.

## Active Iteration

Repo audit + hardening pass (Milestones 0–1 of the audit plan in `~/.claude/plans/you-are-a-world-class-typed-corbato.md`): CI pipeline, unit-test harness, Discord notify route auth, real middleware session validation.

## Last Change Summary

- **CI**: `.github/workflows/ci.yml` — typecheck + lint + vitest + build, plus unauthenticated Playwright smoke job. Needs `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` repo secrets.
- **Unit tests**: Vitest added (`vitest.config.ts`); 36 tests covering `lib/scriptos/parser.ts` and `lib/permissions/access-matrix.ts`. `npm run test`.
- **Security — notify route**: `/api/discord/notify` now requires a Bearer access token (401 otherwise), derives sender identity from the verified JWT (body `senderId` removed — spoofing closed), and 403s unless the caller can view the channel under RLS. Caller updated in `lib/supabase/messages.ts`.
- **Security — auth**: browser client migrated to cookie-backed `createBrowserClient` (`@supabase/ssr`); middleware now validates the session via `getUser()` (forged/expired cookies rejected) and gates `/admin` on server-verified `profiles.is_admin`. **Existing localStorage sessions are not migrated — all users sign in once more after deploy.**
- Quick wins: `typecheck`/`test`/`test:e2e` npm scripts; `updateProject` errors now surface via toast; debug `console.log` removed from ParticleBackground; Supabase image host in `next.config.js` derived from env.
- Fixed broken `e2e/auth-validation.spec.ts` (targeted nonexistent `/auth/signup` + label selectors that never matched) — now passes against the real `/auth` signup mode.
- `sync-manifest.json` at 220 tracked files.

## Second Pass (same session) — DB verification, types, drift fixes

- **Live RLS verified**: every public table has RLS enabled; anon (Riley) sees 0 rows in channels/channel_members/discord_integrations/messages.
- **Recovered + committed** the uncommitted `project_channels_system` DDL as `supabase-migration-project-channels-system.sql`.
- **Fixed a live production outage**: `can_post_channel` / `can_view_channel` / `can_manage_channel` referenced helpers by their old `public.*` names after they moved to `internal`, so all three raised 42883 — breaking the channels SELECT policy and every channel message insert. Fixed via prod migrations `fix_can_post_channel_schema_reference` + `fix_channel_helpers_internal_schema_references`; committed SQL matches.
- **Generated Supabase types** (`lib/supabase/database.types.ts`), client is now `createBrowserClient<Database>`; `Database = any` gone.
- Types immediately caught **4 schema-drift bugs**, all fixed: `scripts.page_count` (broke hub script count), `projects.is_public` (broke projectAccess loading in AuthContext), `sfx_assets` insert used 4 nonexistent columns + missing required `project_id` (every SFX upload failed), CommandPalette queried nonexistent `assets` table (now `project_assets`).

## Third Pass — full-suite logic audit (every page/button/query)

Three parallel audits verified ~180 buttons/actions and every `supabase.from()`
call across all 27 routes against the generated schema. Sign-in redirect loop
fixed and verified live in production (cookie-backed session + validating
middleware, commit 9e68493). Additional defects found and fixed:

- soundtrack SFX panel (5): consumed nonexistent `bucket_path`/`file_name`/
  `category` columns — uploads were unplayable, untitled, and unsavable to the
  Audio Bible. Now reads `audio_url`/`title`/`tags`.
- profile page: `jobs.company/location` don't exist — the select error blanked
  ALL profile lists and stat counts. Now selects `role`/`status`.
- jobs board: failed job post was silent — now toasts the error.
- CrewManagementModal: role dropdown now gated by `manage_crew` (was enabled
  for viewers and silently failed at RLS).
- admin/users: removed duplicate ANALYTICS tab link.

Clean areas: home, projects, project hub, pitch board, portfolio (+manage),
p/[token], s/[token], showcase, studio, editor + ScriptOS libs, Spotify,
lounge + channels + voice, jobs, crew, settings, admin ×4, auth ×3, taskbar/
nav/notifications.

## Last Session

Merged `claude/charming-galileo-fewe3n` (4 commits ahead: Pitch board refactor, Supabase skill install, portfolio_blocks migration fix, merge back). Only conflict was `app/projects/[id]/page.tsx` — replaced the `publishToPortfolio` + manual publish button with a "BUILD PITCH BOARD" link to `/projects/[id]/pitch`. Removed `createPortfolioProject` import, `publishing` state, and `publishToPortfolio` function. Published portfolio entries now show "EDIT BOARD" link instead of "PUBLISHED" badge. All verification passes.

Prior: Polished README with badges, testing section, agent dev section, updated repo map. Created full Sam-persona e2e smoke test suite. Fixed pre-existing ESLint errors across 7 files (unescaped entities) and restructured lounge/page.tsx to fix conditional hooks violation. Consolidated 14 tables with overlapping permissive RLS policies — dropped redundant SELECT policies (project_tasks, project_beats, timeline_items, budget_items, beats, concept_assets, scenes, campaigns, character_castings, script_metadata), converted overlapping ALL policies to specific INSERT/UPDATE/DELETE on portfolio_projects/portfolio_media/portfolio_blocks, scoped scripts SELECT to authenticated role. PR #7 already closed. Implemented leaked-password protection: HIBP k-anonymity check in `lib/password-strength.ts`, toggle in Settings → Data & Privacy (persisted to `profiles.notification_prefs.leak_check`), wired into auth signup and settings password change flows.
- `AGENTS.md` at repo root — universal entry point (read by all AI tools natively)
- `CLAUDE.md` — Claude Code adapter (refs AGENTS.md + MCP config)
- `.github/copilot-instructions.md` — VS Code Copilot adapter
- `.cavern-intelligence/design-tokens.md` — full visual rubric from globals.css
- `.cavern-intelligence/playbook.md` — detailed 7-step change workflow
- `.cavern-intelligence/STATE.md` — iteration tracking file
- `.eslintrc.json` — initialized ESLint with Next.js core-web-vitals
- `sync-protocol.md` — expanded to cover all agent types (Codex, Cursor, Cline, etc.)

## Verification Results

```bash
npx tsc --noEmit    # TypeScript: clean
npm run build       # Next.js build: clean (warnings only)
npm run lint        # ESLint: configured (pre-existing warnings only)
npm run sync-intel  # Manifest: 216 files
```

## Pre-existing Lint Warnings (non-blocking)

- `react/no-unescaped-entities` — all fixed
- `react-hooks/rules-of-hooks` in lounge/page.tsx — fixed (hooks hoisted above guard)
- `@next/next/no-img-element` — 20+ occurrences, use <Image /> when refactoring
- `react-hooks/exhaustive-deps` — 15+ occurrences across files, add deps when refactoring
- `jsx-a11y/alt-text` — 3 occurrences, add alt text when refactoring

## 2026-11-28 — Pre-trim handoff (Nov 24–28 run log)

The hourly sweep's Resume-here item 1 had grown to ~54 KB of run IDs and timestamps. Per the Nov 28 nightly review (#849, P2) and RULES 8 it was cut to a compact handoff; the pre-trim text is preserved here verbatim.

1. **`main` is current.** 2026-11-24 (the takeover session): #755, #756, #759, #760, #763, #764 merged, and the three 2026-11-23 migrations applied to production and staging (item 2; the drift check is green). 2026-11-26: #765 fixed the stale e2e expectations the takeover merges left behind, #767 the real places and breakdown bugs behind the nightly clusters, #766 the nightly-review workflow, #655 (one home page) and #747 (the dependency group) merged, #768 fixed the sign-in redirect (the stale session boot had adopted could sign out a fresh sign-in), and #769 fixed the Lounge composer sliding under the phone keyboard. #771 thinned the editor page and #772 thinned the project hub page (phase 7), and #774 fixed the 3.33 offline-queue desync (a content-only script write is now reconciled into the shared document when the script opens; the live two-browser check stays open as BACKLOG 3.33 leftover (iii)). #775 keyed the call-sheet calls by character id and the crew sheet's place by link (3.18 film graph). #776 added format-shaped exports and a publishing step for video and prose (3.51). #778 fixed the garbled merge's two remaining mechanisms (3.33 leftover (i)) — sends now follow connection health through a BroadcastGate, and script seeds no longer share one baseline client id; leftovers (ii) the ~1-in-6 cowriting flake and (iii) the two-browser live check stay open. #780 scrubbed the Perch-bundled CourtListener token from `.perch/mcp.json` (placeholders now). #781 added the game-script-shaped export and a build sheet (3.51). #782 keyed casting notes and candidates by character id (3.18) — with migration `20261126000100`, which the owner applied to production AND staging ~20:53 CST ("Done on both"); the Casting Board backfill is done and the drift re-run (45931715972) is green, confirming the apply (run 45924707130, 19:49 CST, was the red one — the 15 missing lines were all that migration's objects). #783 thinned the landing page (phase 7). #785 merged the confirmed screenshot reading (WELCOME heading, owner's greeting, BEGIN YOUR FILM section removed). #786 fixed the Studio header as one unit with the phone picker at the iOS zoom floor — LIVE-VERIFIED by the owner on his phone ~21:19 CST ("Pass on those 2": scroll-as-one-unit and picker no-zoom both pass). #788 added the project-office section (owner controls no longer open the page). #789 gave Advertising and Copywriting their own guide workflows — the audit's fallthrough finding (they silently got the short-film guide) is fixed. **Open:** #731 (e2e-red) stays open until a nightly goes green; tonight's run (run 46004453288, 07:07–07:26 CST Nov 27) was the fourteenth test and the first on the fixed HEAD, covering #769's phone-keyboard fix, the #774 3.33 fix, the #775 call-sheet keying, the #776 format-publish spec, the #778 garbled-merge fix, the #781 game-script export, the #782 casting keying, the #783 landing thin and the #785/#786/#788/#789/#790/#791 mobile batch, the #792 field-frames fix, the #793 island-to-phones build, the #794 home-nav/Learn fix, the #795 overlay/back fix, the #796 portfolio D0 fix, the #797 pixel loader, the #798 island one-row fix, the #799 editor-gutter fix, the #800 slim home nav, the #802 Capture-sheet grip, the #804 deck-fit phones and the #803 film-grain sliders, the #805 disc switches and the #809 Capture exit animation — and it FAILED on all five shards (21 tests: 4 + 6 + 3 + 3 + 5), so #731 stays open (now 26 comments; the sweep posted a log diagnosis on #731, comment 7220303509). Recurring from Nov 26: breakdown-doubt, view-as / view-as-role, island — #765/#767 did not clear them. Deterministic leads: the a11y link-contrast failure ("Write a post" to /admin/hub, 1.55:1), a mobile color-contrast failure, a duplicate "Flags" link (today-owner strict-mode), breakdown-doubt counts, home-routing URLs, admin-sweep navigation aborts; the rest reads as load (150 s / 120 s timeouts, context destroyed by navigation). No single root cause — reproduce one spec alone first. Next run is the fifteenth test. #790 merged (home: 'Jump back in' leads the signed-in home, per the owner's phone note). #791 merged (phone: 16px floor app-wide with a settled reveal — the open 16px question is answered: the floor is app-wide, in `app/globals.css` + `PhoneKeyboard`). #792 merged (studio: highlighted fields fit their frames, 21:38 CST). #793 merged (island: the island is the phone's surface — compact dock, Capture beside it, fitted both orientations, 21:55 CST). #794 merged (phone: home nav clears the clock; Learn links land on the feed, 22:15 CST). #795 merged (phone: lounge layers you can leave, a back that goes back, bars that step aside on focus — the overlay/back pattern, 22:09 CST). #796 merged (portfolio: phone cards that fit, and a play button only when it plays, 22:23 CST). #797 merged (brand: the pixel loader — the mark, a star on an orbit, on every loading surface, 22:39 CST). #799 merged (editor: the scene gutter stays out of the phone's script, 22:43 CST). #800 merged (phone: a slim home nav — the mark tucked under the clock, 22:52 CST). #802 merged (mobile: the Capture sheet drags — the grip is real now, 23:00 CST). #803 merged (settings: film grain sliders — amount and speed, the owner asked for them directly, 23:21 CST). #807 closed as superseded by #816 (island: one scrollable row — and the split button is a choice; rebased head `d8580bc`). #808 closed as superseded by #816 (split: the divider drag paints, and commits once; rebased head `91c2f39`). #804 merged (island: the deck fits a phone — panels span the screen, the top bell drops, 23:07 CST). #805 merged (ui: every switch is the disc — the pill and the hand-copies retire, 23:42 CST). #806 closed as superseded by #816 (editor: the script scrolls barless on a phone). #809 merged (mobile: Capture leaves by sliding home — on every close, 23:49 CST). #810 closed as superseded by #816 (cavern: a clean screen — no narration, no Listen button). #811 closed as superseded by #816 (hub: one page, honest numbers — the schedule, brief, guide and office fixes from the owner's ~23:31 CST hub burst). #812 closed as superseded by #816 (hub: the project page leaves room for the island). #813 closed as superseded by #816 (studio: readiness in one line per blocker — and casting speaks once, Production overhaul P0.5). #798 merged (island: the collapsed compact island is one row — Capture stays at its end, 22:29 CST; fixes the editor two-row wrap from the owner's phone trial). **Nov 27 owner rulings (~08:59 CST):** (1) TOOL HEADER FIRST — every Studio tool page leads with its header card; Library, Mood boards and Production were the offenders (Production's tool browser sat above the open tool's header); Post/Overview/Scenes/Promos/Share already complied; Pitch (the deck itself) is the exception. (2) VIEW-AS IS ON-DEMAND — keep the feature (owner-only; crew never see it; the outsider preview is deliberately the same empty "This page doesn't exist" a real outsider gets), but the sticky yellow banner came off every screen: the switch + preview state now live together on the project page in a block gated on the REAL owner (before, previewing hid the switch itself, so the banner's Back to me was the only exit); the view-as-role e2e exit now goes through the project page, so the 14th run's view-as-role failures are partly stale expectations. (3) POOLING under the Vercel cap, per RULES 9 / §2b: PRs #806–#813 plus both fixes above went as ONE PR **#816** (feat(batch): Nov 27 pool — hub, island, split, game, readiness, tool headers, view-as; branch `claude/pool-nov27-batch`, head `f300bdd`, base `cf48222`, risk/medium; the seven PRs closed as superseded, unmerged). Open queue is now TWO: #827 + #784 (PAUSED). **#825 MERGED** (fix(layout): one screen means one screen; remove the Lounge project pill; fixes from the merge review; squash `da839841`, 16:47 CST) — the #825 session merged it on green CI (CI run 46077547043 on the final head `fd9c33f`: checks/database/gate/risk/conventional/history/changes success; Supabase Preview skipped); risk/high, so RULES 11 review gated the merge. Its heads also PASSED the mobile audit twice (run 46075919435 on `babff8c`, run 46077547104, 22:35–22:42 CST, on `fd9c33f`: 'The phone audit holds against the baseline (7 view(s) are better)' — /hub, /today, /auth underBar 0 in both orientations, /settings small 0), the first green audit heads since #802 — the one-screen fix (continue offer below the fixed top bar) works and is now on main. #825 also added migrations `20261127000100` (characters_rename definer) and `20261127000200` (review fixes: exact-equality merge dedupe, fringe created_by pinned, casting candidates writable only by casting.decide, over-budget alert re-arm) and BACKLOG 3.55 (review of the 88 merges since 1 November — Haiku sweep, verified by the lead; full text in backlog-detail.md 3.55). **#827 opened** (fix(phone): bottom sheets clear the island as it stands, deck open included; branch `claude/sheet-clears-deck`, head `3c742b57`, base `be7666cd` — now 2 merges behind main, risk/medium; checks/database skipped/gate/risk/conventional/history/changes success, GitGuardian success, Supabase Preview skipped; mobile-audit FAILED on the head (run 46075076202, 22:11–22:18 CST) with the same 9-violation signature — the thirty-eighth failed head — but its base predates #825's fix, so a rebase onto `da839841` should clear it; merge is the #827 session's call). **#816 `checks` is GREEN:** the pooling session applied the sweep's bible-drift diagnosis — commit `b2f50a6` ("docs(intel): regenerate the bible for the view-as move", inventory.md only, 09:11 CST) — and the `checks` job passed on the new head (CI run 46022627447: checks/database/gate/risk/conventional/history/changes success; Supabase Preview skipped; review cancelled). The earlier red was the stale inventory on head `f300bdd` (CI run 46020833861, job 140579826422; the sweep's diagnosis is comment 7221700714). All required checks are green on `b2f50a6`; the PR is merge-ready on CI (risk/medium, gate green) and its merge is the pooling session's call. Its base `cf48222` was 6 merges behind main — now resolved: the pooling session merged main into `claude/pool-nov27-batch` (commit `38d787a9`, 15:52 CST Nov 27; parents `b2f50a62` + `f48176e7`), so the branch is up to date with main and no rebase is needed before merging. **#816 MERGED** (feat(batch): Nov 27 pool — hub, island, split, game, readiness, tool headers, view-as; squash `be7666cd`, 16:00 CST) — the pooling session merged it on green CI (CI run 46073133675 on head `38d787a9`: checks/database/gate/risk/conventional/history/changes success; Supabase Preview skipped). Mobile-audit run 46073133663 failed on the merged head with the same 9-violation signature (portrait /hub, /today, /auth underBar 2; /settings small 3 both orientations; landscape /, /hub, /today, /auth underBar 2) — the thirty-sixth failed head; the #811 portrait clearing did not survive the pool, and the audit red now rides on main's HEAD. The pool's content (hub, island, split, game, readiness, tool headers, view-as) is on main. Mobile-audit still failed on the new head (run 46022627437, see below). **#817 merged** (docs(intel): sync STATE — #816 pools #806–#813, #816 checks red (bible drift); squash `2ef1043`); HEAD is now `2ef1043`. Main CI on `2ef1043` is GREEN (CI run 46023828677: checks/database/sbom/history/changes success; Supabase Preview failure = standing); secret scan success (run 46023828667). **#819 merged** (docs(intel): sync STATE — main CI database flake again on `815dbd82`, drift green; squash `a0cccd20`, 11:05 CST); HEAD is now `a0cccd20`. **Main CI is GREEN again on the new HEAD** (CI run 46039064522: checks/database/sbom/history/changes success; Supabase Preview failure = standing; secret scan + SBOM success) — the `database` job passed on `a0cccd20`, so the port-54322 flake on `815dbd82` (CI run 46030238576, job 140611953368, 10:03–10:04 CST, failure mail 10:07:40 CST; the exact signature of run 45948105421 on `859eb7a8`, fixed then by a failed-job re-run) is superseded by the new HEAD's green run, and the blocked re-run is now moot (the sweep's fine-grained token carries Contents + Pull requests only, no Actions write — the re-run endpoints 404). Nightly review is green on the new HEAD too (run 46043363686, scheduled, 11:37 CST, success). Drift is still green (scheduled run 46036171080, 10:44 CST, success), so the migration line through `20261126000100` still holds. **Vercel cap resets ~22:52 CST Nov 27**; one redeploy of main after the reset lands everything queued since #800. #816's preview deployment was skipped (Ignored, Vercel bot comment 7221486283, 09:11 CST) — the cap is still in effect. **#821 merged** (docs(intel): sync STATE — main CI green again on `a0cccd20`, nightly review green; squash `1299716a`, 12:00 CST); HEAD is now `1299716a`. **Main CI is GREEN on the new HEAD too** (CI run 46046227699, push, 12:00 CST: checks/database/sbom/history/changes success; Supabase Preview failure = standing; secret scan run 46046227681 + SBOM run 46046227748 success). **#822 merged** (docs(intel): sync STATE — #821 merged, main CI green on 1299716a; squash `61b299d6`, 13:04 CST); HEAD is now `61b299d6`. **Main CI is GREEN on the new HEAD too** (CI run 46054021098, push, 13:04 CST: checks/database/sbom/history/changes success; Supabase Preview failure = standing; secret scan run 46054021169 + SBOM run 46054021035 success). **#823 merged** (docs(intel): sync STATE — #822 merged, main CI green on 61b299d6; squash `e5ec1173`, 14:01 CST); HEAD is now `e5ec1173`. **Main CI is GREEN on the new HEAD too** (CI run 46060705829, push, 14:01 CST: checks/database/sbom/history/changes success; Supabase Preview failure = standing; secret scan run 46060705830 + SBOM run 46060705787 success). **#824 merged** (docs(intel): sync STATE — #823 merged, main CI green on e5ec1173; squash `f48176e7`, 15:00 CST); HEAD is now `f48176e7`. **Main CI is GREEN on the new HEAD too** (CI run 46067418495, push, 15:00 CST: checks/database/sbom/history/changes success; Supabase Preview failure = standing; secret scan run 46067418213 + SBOM run 46067418309 success). Agent status run 46068853759 (scheduled, 15:13 CST) completed success on `f48176e7`. **Main CI is GREEN on the new HEAD too** (CI run 46073879520, push, 16:00 CST: checks/database/sbom/history/changes success; Supabase Preview failure = standing; secret scan run 46073879563 + SBOM run 46073879550 success). **#826 merged** (docs(intel): sync STATE — #824 merged, main CI green on f48176e7; squash `f9e8235a`, 16:14 CST); HEAD is now `f9e8235a`. **Main CI is GREEN on the new HEAD too** (CI run 46075356908, push, 16:14 CST: checks/database/sbom/history/changes success; Supabase Preview failure = standing; secret scan run 46075356914 + SBOM run 46075356963 success) — resolves the in-progress item the 16:15 run left open. **Main CI is GREEN on the new HEAD too** (CI run 46078739713, push, 16:47 CST, on `da839841`: checks/database/sbom/history/changes success; Supabase Preview failure = standing; secret scan run 46078739727 + SBOM run 46078739726 success). **Drift went red on the merge push, then green:** the push drift run 46078739688 (22:47:24Z, on `da839841`) failed — the two #825 migrations were not yet applied, so the repo fingerprint ran ahead of production (budget_check_over + characters_rename bodies, budget_fringes + casting_candidates policies); the migrations were applied by hand after the merge (per repo law) and the dispatched drift run 46078889053 (workflow_dispatch, 22:48:55Z) is green ('No drift: target database matches supabase/schema.fingerprint (3206 objects)'), failure mail 16:48:07 CST. No new e2e run — nightly e2e still the fourteenth (run 46004453288, 21 tests); #731 open, 26 comments, unchanged. Vercel cap: reset ~22:52 CST Nov 27; Vercel bot comments on #826 (16:00:51 CST) and #827 (16:11:48 CST) show deployments 'Building' rather than the 'Ignored' skip on #816 — possibly the cap eased, not treated as proof the reset landed. **#828 merged** (docs(intel): sync STATE — #825 merged, main CI green on da839841, audit green on #825's head; squash `975b1474`, 17:11 CST); HEAD is now `975b1474`. **Main CI is GREEN on the new HEAD too** (CI run 46081039396, push, 17:11 CST: checks/database/sbom/history/changes success; Supabase Preview failure = standing; secret scan run 46081039359 + SBOM run 46081039313 success) — resolves the in-progress item the 16:54 run left open. **#829 opened** (docs(rules): the push discipline lives in RULES 9; branch `claude/rules-push-discipline`, head `d570022`, base `975b1474` — up to date with main, risk/high — the pr-risk bot: 'Do not merge on a green CI alone: it needs a review in a Claude session', so RULES 11 review gates the merge; checks/database skipped/gate/risk/conventional/history/changes success, GitGuardian success, Supabase Preview skipped). Owner direction (Nov 27): the deploy discipline (2–3 PRs open, one push per PR, batch related changes, verify fully locally before the first push, never chase a moving main, risk-high rides solo) moves from STATE §2b into RULES 9, with both cap hits (2026-11-15, 2026-11-26) named; STATE §2b shrinks to a pointer. **#827 rebased** onto `975b1474` (new head `6d5805b`, base now current; CI run 46084557655 green: checks/gate/risk/conventional/history/changes success, database skipped, GitGuardian success, Supabase Preview skipped; mobile-audit in progress on the new head, run 46084557721, started 17:48 CST — the next run checks the result). Open queue is now THREE: #829 + #827 + #784 (PAUSED). **Vercel cap has eased:** #829's preview deployment is Ready (Vercel bot comment 7230446727, 17:50 CST; 'nextCommitStatus': 'DEPLOYED'), after the 'Building' comments on #826/#827 — previews are landing again ahead of the ~22:52 CST reset estimate. No new e2e run — nightly e2e still the fourteenth (run 46004453288, 21 tests); #731 open, 26 comments, unchanged. No new failure mail since the 16:48:07 CST drift mail; no new GitGuardian mail since Nov 25. **#827 MERGED** (fix(phone): bottom sheets clear the island as it stands, deck open included; squash `fcbe664`, 17:56 CST) — the #827 session merged it on green CI (CI run 46084557655 on the rebased head `6d5805b`: checks/gate/risk/conventional/history/changes success, database skipped, GitGuardian success, Supabase Preview skipped). **Mobile audit PASSED on the rebased head** (run 46084557721, completed success) — the rebase onto `975b1474` cleared the thirty-eighth-head signature, so the audit red now rides nowhere. **Main CI is GREEN on the new HEAD too** (CI run 46085227149, push, 17:56 CST, on `fcbe664`: checks/database/sbom/history/changes success; Supabase Preview failure = standing; secret scan run 46085227142 + SBOM run 46085227293 success). **#829's head moved** (`7226283`, rebased onto `fcbe664`; CI run 46085235259 green; risk/high, RULES 11 review still gates the merge). Open queue is now TWO: #829 + #784 (PAUSED). **#829 MERGED** (docs(rules): the push discipline lives in RULES 9; squash `f37167b6`, 18:36 CST) — the push discipline now lives in RULES 9 on main and STATE §2b is the shrunken pointer (that change rode in the merge itself). Checks green on the merged head `356d97e7` (checks/gate/risk/conventional/history/changes success, database skipped, GitGuardian success, Supabase Preview skipped). Note: no review comment or API review is recorded on #829 despite the risk/high RULES 11 note — the merge went through the ruleset; the sweep records the observation and does not re-litigate it. **Main CI is GREEN on the new HEAD too** (CI run 46088753604, push, 18:36 CST, on `f37167b6`: checks/database/sbom/history/changes success; Supabase Preview failure = standing; secret scan run 46088753672 + SBOM run 46088753694 success) — resolves the in-progress item the 18:05 run left open (main CI on `44c6023`, run 46086501211, also green: checks/database success). **#831 OPENED** (feat(batch): spec backlog batch 1 — game deaths, sound deck, boot loader, jobs card; branch `claude/pool-nov27-batch2`, head `3f5fdd6c`, base `44c60233` — 1 merge behind main, risk/medium; CI run 46088739658 green: checks/gate/risk/conventional/history/changes success, database skipped, GitGuardian success, Supabase Preview skipped; **mobile-audit PASSED** on the head (run 46088739634) — the third green audit head in a row after #825's and #827's rebased head; Vercel preview DEPLOYED). Merge is the pooling session's call; the branch needs main merged in first — the ruleset requires it up to date. Open queue is now TWO: #831 + #784 (PAUSED). **Vercel cap — mixed signals this hour:** #829's rebased head `7226283` preview was Ignored (Vercel bot comment 7230446727 updated 00:25:14Z, 'nextCommitStatus': 'IGNORED'), but #831's preview DEPLOYED (comment 7231040113, 18:37 CST) — previews are landing again as of 18:37 CST; the cap reset estimate is still ~22:52 CST tonight. No new e2e run — nightly e2e still the fourteenth (run 46004453288, 21 tests); #731 open, 26 comments, unchanged. No new failure mail; no new GitGuardian mail since Nov 25. **#832 merged** (docs(intel): sync STATE — #829 merged, #831 opened, main CI green on f37167b6; squash `7e1d806d`, 19:05 CST); HEAD is now `7e1d806d`. **Main CI is GREEN on the new HEAD too** (CI run 46091335417, push, 19:05 CST, on `7e1d806d`: checks/database/sbom/history/changes success; Supabase Preview failure = standing; secret scan run 46091335555 + SBOM run 46091335567 success) — resolves the in-progress item the 19:05 run left open. **#831's base is now 2 merges behind main** (`f37167b6`, `7e1d806d`); its head `3f5fdd6c` is still green on all checks, re-verified this run (checks/gate/risk/conventional/history/changes success, database skipped, GitGuardian success, Supabase Preview skipped; mobile-audit PASSED, run 46088739634) — merge is the pooling session's call; the branch needs main merged in first. No new e2e/drift/nightly runs — nightly e2e still the fourteenth (run 46004453288, 21 tests); #731 open, 26 comments, unchanged. No new failure mail since the 16:48:07 CST drift mail; no new GitGuardian mail since Nov 25. **Mobile-audit is red on thirty-five PR heads since #788** (#788 run 45928029230, #785 run 45928758702, #790 runs 45930483025 and 45931324691, #791 run 45932934838, #792 runs 45933677333 and 45934647145, #793 run 45936168901, #795 run 45937782163, #794 run 45938270588, #796 run 45938943841, #797 runs 45939666134 on its intermediate head `24b017e` and 45940328314 on its merged head `1f841c6`, #799 run 45941266347 on its branch head `f59c463`, #802 run 45941381409 on its earlier head `d0968d6`, #800 run 45941642117 on its merged head `949a106`, #803 run 45942172477 on its head `1439abb`, #804 runs 45942426955 on its head `7a3ed2f` and 45943197378 on its rebased head `f9d53bb`, #803 run 45943359496 on its head `c6e7758`, #805 run 45943457628 on its head `e02c724`, #803 run 45944356867 on its rebased head `e37fe16`, #806 run 45944795228 on its rebased head `e278624`, #807 run 45944756407 on its head `d947a97`, #805 run 45946329682 on its merged head `85d673c`, #809 runs 45946271801 on its earlier head `cc32be9` and 45947450232 on its head `4d23017`, #810 run 45946225758 on its head `d14efab`, #807 run 45945867804 on its rebased head `d8580bc`, #808 run 45945880002 on its rebased head `91c2f39`, #811 run 45947788730 on its head `c79de66`, #812 run 45947712453 on its head `5c73ae3`, #813 run 45948083333 on its head `55a63a9`, #816 run 46020833800 on its head `f300bdd`, #816 run 46022627437 on its head `b2f50a6`): the phone audit got worse against the baseline. **But the streak broke once: #802's audit on its merged head `3968294` completed SUCCESS (run 45942483739) — the first green audit since the streak began — then #803's, #804's, #805's, #806's, #807's, #808's, #809's, #810's, #811's, #812's and #813's heads went red again**, so the red persists on the newest heads and on main's HEAD. #803's /settings small 3 persisted on its merged head — the new sliders' small text is now on main, and the audit will flag it on every head until it is fixed or the baseline moves. **#811's head clears the portrait set: /hub, /today and /auth are all underBar 0 on `c79de66` (run 45947788730)** — the first head since #788 to clear the portrait underBar counts; the hub-logic fixes moved them, and #812's head (without #811) still flags all three at 2, so the clearing is #811's, not the island-room change. Landscape on #811's head still flags /, /hub, /today, /auth underBar 2 plus /settings small 3, and #813's head (also without #811) still shows the full portrait set at 2. **The clearing did not survive the pool:** #816's head flags portrait /hub, /today, /auth at underBar 2 again (run 46022627437), plus /settings small 3 both orientations and landscape /, /hub, /today, /auth underBar 2 — the same steady signature. #807's head brings the full landscape set back (/, /hub, /today, /auth underBar 2). #805's audit on `1471d55` was cancelled by a new push; its merged head `85d673c` failed (run 45946329682). #803's head adds a new failing dimension of its own: portrait and landscape /settings small 3 (allowed 1) — the new film-grain sliders' small text. #803 has since rebased onto `05c49a3` (head `e37fe16`, audit in progress). On the newest completed heads the portrait signature is steady — /hub, /today, /auth underBar 2 — except #811's, which clears it, while the landscape set moves: #803's and #804's first heads flagged no landscape route as worse (only /cavern underBar 1 in the table), #800's head had landscape /, /hub, /today, /auth underBar 2, and #804's rebased head is back to landscape / underBar 2. #804's deck-fit build did not move the portrait counts. The per-route counts move between runs, so the red itself, not the exact counts, is the stable fact — and a green run on #802's head against the same routes says the audit itself is flaky, not just the code. It is not a required check, so #785/#788/#790/#791/#792/#793/#795/#794/#796/#797/#799/#800/#802/#804/#805/#809 all merged with it red, and the red now rides on main's HEAD. #798 merged with its audit run cancelled (superseded by a rebase), so it has no completed audit on the merged head; #805's audit run on `8ffc840` was likewise cancelled by a new push (head now `e02c7242`). The mobile-fix session owns the fix — do not update the baseline to hide it. **Vercel's free-plan deploy limit hit again tonight** (`api-deployments-free-per-day`, over 100): preview deploys fail on #802–#813 since ~22:52 CST (new failures on #809/#811/#812/#813, mails 23:43–23:49 CST), so no PR preview builds until the limit resets (~24h); the production deploys for #800/#802/#804/#803/#805/#809 are unverified and very likely also blocked — the owner's phone will not see #800/#802/#804/#803/#805/#809 until a deploy lands. No code fix (RULES 9: fewer deployments, not a bigger plan); the standing condition is already in STATE §2b/§5. **Main CI database flake, fixed by re-run:** the `database` job failed on `859eb7a8` (#809 merge, run 45948105421) — `supabase db start` hit port 54322 already in use on the runner, an infra flake, not code; the failed-job re-run (attempt 2) completed success, so main CI is green again on `859eb7a8`. **Owner steer ~21:19 CST:** the answer bar (the buildable answer to the un-removable Apple ∧/∨/✓ keyboard bar) is NOT a vertical stack — island/pill form, capture (+) button beside it, swipe gestures to move between fields/questions the way Apple's bar steps with ∧/∨. **Owner direction, Nov 26 late evening (~21:47–22:08 CST):** a pixel-art loader family from the brand mark (design at `hidden_files/loader-design.md`, not yet built); a per-project brain — one needs-read + ranking behind the buttons/recommendations, visualized as the project's cavern with departments lit/dark by need (specced; decisions CLOSED ~22:26 CST: Home loudness = QUIET per-project line, cavern viz SITS ABOVE the hub's stat sections); the portfolio hero is void, default covers weak, the play button is fake and the grid chops cards on phones — redesign specced, D0 quick fixes are #796; LIGHTING RULE: ambient light layers must be OVERSIZED past the page's top/bottom edges so scrolling never hits a hard edge/seam; a SCALE AUDIT is demanded — the per-Apple-behaviour compensations (notch→pill→keyboard) fight each other, ScriptOS mobile is the worst casualty (specced at `hidden_files/SCALE-AUDIT.md`); the island-inheritance question is open — what the island could take over (pill descriptors, the editor's PhoneToolStrip as its typing face, ⌘K via its Search slot, project-brain next-up as context). **Caps-layer doctrine (owner, ~22:26 CST):** the island is NOT a mirror of what the mouse sees — it EXPANDS functionality through the Caps Lock layer (Caps holds the deck open, every control on a fixed key by meaning: Q create, W jump, E find, R view, T share, Y people, U note, I live; Escape dismisses). Pill-context expansion means feeding real slotted ACTIONS and toggles into that layer on every surface — hub + the 43 Studio tools publish almost none today; phone form is the open deck + the typing/answer face (IP4). **Island phone trial (owner, ~22:14 CST, 4 screenshots):** Home's collapsed pill PASSES and the open deck PASSES — it renders the editor's and Studio's descriptors, so the descriptor inheritance already works in production; ONE defect — in the editor the collapsed island wrapped to two rows (title row, then Capture + alone centred), eating script space: root cause `.main`/`.inline` flex-wrap in the compact face, fixed in #798. **The owner tested #769 on his phone ~19:49 CST and it FAILED** — the keyboard and mobile are still broken, and rotating between landscape and portrait messes it up. His 10 annotated screenshots are a design language, not pure bug reports: a red X means REMOVE/REPLACE, text beside it is HIS suggested alternative — so the sign-up heading becomes 'WELCOME' with his greeting copy 'Good to see you again, misfit.', and the landing 'BEGIN YOUR FILM' closing section is to be REMOVED, not fixed; the circled items stand as problem highlights (Studio bars overlapping on portrait; Lounge landscape wider than the viewport, island pill over the composer; editor typing under the iOS AutoFill/accessory bar). A mobile-fix batch is open in a side chat, one PR per bug. **He confirmed the corrected reading ~20:01 CST** ('Since we had a duplicate, u know' — the duplicate greeting line was the tell), and #785 merged it: sign-up heading JOIN THE → WELCOME (lower line CAVERN kept; the italic 'Join the cavern.' subline untouched), sign-in greeting 'Good to see you again, misfit.' (one line, replaced — no duplicate), landing BEGIN YOUR FILM section removed; visual proof is his phone after deploy. **#784 (service-worker auth-cache change) is PAUSED unmerged** — it was built on the misread of those screenshots; his word is the gate. **#768 is LIVE-VERIFIED by the owner (~18:55 CST):** a fresh sign-in lands inside the app with no refresh — the sign-in redirect fix's proof is complete. **The owner's queue (2026-11-26):** restructure phase 7 continues — jobs, press kit still to thin (editor, project hub and landing done, #771/#772/#783; Lounge already thin); one page per PR, e2e per page — then phase 8 (Studio routes). The owner widened the mandate on 2026-11-26 — Muse decides Cavern build, design and merge calls on his behalf within these rules — and the hourly repo sweep now also keeps these data files in sync and fixes failing scheduled runs. The `.perch` CourtListener token was scrubbed from the repo on 2026-11-26 — it proved to be Perch's bundled built-in token (CourtListener confirmed no account exists under the owner's email, so there was nothing of his to rotate); a real token belongs only in his local `~/.perch/mcp.json`, never committed, and the repo stays public by his call. Start with `git switch main && git pull`. **#833 merged** (docs(intel): sync STATE — #832 merged, main CI green on 7e1d806d; squash `3fff05d3`, 20:02 CST); HEAD is now `3fff05d3`. **Main CI is GREEN on the new HEAD too** (CI run 46096107956, push, 20:02 CST, on `3fff05d3`: checks/database/sbom/history/changes success; Supabase Preview failure = standing; secret scan run 46096108081 + SBOM run 46096107948 success) — resolves the in-progress item the 19:54 run left open. **#831's base is now 3 merges behind main** (`f37167b6`, `7e1d806d`, `3fff05d3`); its head `3f5fdd6c` is still green on all checks, re-verified this run (checks/gate/risk/conventional/history/changes success, database skipped, GitGuardian success, Supabase Preview skipped; mobile-audit PASSED, run 46088739634) — merge is the pooling session's call; the branch needs main merged in first. No new e2e/drift runs — nightly e2e still the fourteenth (run 46004453288, 21 tests); #731 open, 26 comments, unchanged. No new failure mail since the 16:48:07 CST drift mail; no new GitGuardian mail since Nov 25. Vercel cap resets ~22:52 CST tonight; #833's Vercel bot comment (20:01 CST) shows the deployment Building. **#834 merged** (docs(intel): sync STATE — #833 merged, main CI green on 3fff05d3; squash `a552c107`, 21:00 CST); HEAD is now `a552c107`. **Main CI is GREEN on the new HEAD too** (CI run 46100760716, push, 21:00 CST, on `a552c107`: checks/database/sbom/history/changes success; Supabase Preview failure = standing; secret scan run 46100760757 + SBOM run 46100760660 success) — resolves the in-progress item the 20:54 run left open. **#835 OPENED** (feat(scriptos): the suite's context as priors for the reader (3.21); branch `claude/deep-brain`, head `1efd7410`, base `a552c107` — up to date with main, risk/high — the pr-risk bot: 'Do not merge on a green CI alone: it needs a review in a Claude session', so RULES 11 review gates the merge; CI run 46104777073 green: checks/database/gate/risk/conventional/history/changes success, GitGuardian success, Supabase Preview skipped; mobile-audit IN PROGRESS on the head, run 46104777105, started 21:50 CST — the next run checks the result). **#831's base is now 4 merges behind main** (`f37167b6`, `7e1d806d`, `3fff05d3`, `a552c107`); its head `3f5fdd6c` is still green on all checks, re-verified this run (checks/gate/risk/conventional/history/changes success, database skipped, GitGuardian success, Supabase Preview skipped; mobile-audit PASSED, run 46088739634) — merge is the pooling session's call; the branch needs main merged in first. Open queue is now THREE: #835 + #831 + #784 (PAUSED). No new e2e/drift runs — nightly e2e still the fourteenth (run 46004453288, 21 tests); #731 open, 26 comments, unchanged. No new failure mail since the 16:48:07 CST drift mail; no new GitGuardian mail since Nov 25. Vercel cap resets ~22:52 CST tonight; #835's Vercel bot comment (21:51 CST) shows the deployment Building. **#836 merged** (docs(intel): sync STATE — #834 merged, main CI green on a552c107; squash `fa874939`, 22:01 CST); HEAD is now `fa874939`. **Main CI is GREEN on the new HEAD too** (CI run 46105600552, push, 22:01 CST, on `fa874939`: checks/database/sbom/history/changes success; Supabase Preview failure = standing; secret scan run 46105600534 + SBOM run 46105600545 success) — resolves the in-progress item the 21:54 run left open. **#835 mobile-audit PASSED** (run 46104777105, completed success) — the audit is green on the head, so #835 is fully green on CI + audit; risk/high, RULES 11 review still gates the merge (no API review recorded on the PR); its base `a552c107` is now 1 merge behind main. **#837 OPENED** (feat(boards): expiring share link, board access, annotation pins, link preview (4.5); branch `claude/mood-boards`, head `57c83fa5`, base `fa874939` — up to date with main, risk/high — the pr-risk bot: 'Do not merge on a green CI alone: it needs a review in a Claude session', so RULES 11 review gates the merge; CI run 46106752407 green: checks/database/gate/risk/conventional/history/changes success, GitGuardian success, Supabase Preview skipped; mobile-audit PASSED on the head (run 46106752440); Vercel preview DEPLOYED. Three migrations ride with it — `20261127000500` board share expiry, `20261127000510` board access, `20261127000520` board pins — apply to production, then staging, then the drift check, after merge; the PR rides solo per RULES 9. Merge is the #837 session's call.) **#831's base is now 5 merges behind main** (`f37167b6`, `7e1d806d`, `3fff05d3`, `a552c107`, `fa874939`); its head `3f5fdd6c` is still green on all checks, re-verified this run (checks/gate/risk/conventional/history/changes success, database skipped, GitGuardian success, Supabase Preview skipped; mobile-audit PASSED, run 46088739634) — merge is the pooling session's call; the branch needs main merged in first. Open queue is now FOUR: #837 + #835 + #831 + #784 (PAUSED). No new e2e/drift runs — nightly e2e still the fourteenth (run 46004453288, 21 tests); #731 open, 26 comments, unchanged. No new failure mail since the 16:48:07 CST drift mail; no new GitGuardian mail since Nov 25. Newest GitHub mail 22:16 CST (#837 risk comment + Vercel comment). **#838 merged** (docs(intel): sync STATE — #836 merged, main CI green on fa874939, #837 opened; squash `9d0abc24`, 23:03 CST); HEAD is now `9d0abc24`. **Main CI is GREEN on the new HEAD too** (CI run 46110315214, push, 23:03 CST, on `9d0abc24`: checks/database/sbom/history/changes success; Supabase Preview failure = standing; secret scan run 46110315187 + SBOM run 46110315201 success) — resolves the in-progress item the 22:54 run left open. **#831's base is now 6 merges behind main** (`f37167b6`, `7e1d806d`, `3fff05d3`, `a552c107`, `fa874939`, `9d0abc24`); its head `3f5fdd6c` is still green on all checks, re-verified this run (checks/gate/risk/conventional/history/changes success, database skipped, GitGuardian success, Supabase Preview skipped; mobile-audit PASSED, run 46088739634) — merge is the pooling session's call; the branch needs main merged in first. **#837's base `fa874939` is now 1 merge behind main; #835's base `a552c107` is now 2 behind** — both still green on CI + audit, re-verified this run; risk/high, RULES 11 review still gates each merge (no API review recorded on either PR). Two issue_comment-triggered Claude review runs on main at ~23:00–23:01 CST (46110072310, 46110189636) completed success with no review recorded on any open PR — observation only, no action. Open queue still FOUR: #837 + #835 + #831 + #784 (PAUSED). No new e2e/drift runs — nightly e2e still the fourteenth (run 46004453288, 21 tests); #731 open, 26 comments, unchanged. No new failure mail since the 16:48:07 CST drift mail; no new GitGuardian mail since Nov 25. Newest GitHub mail 23:00 CST (#838 risk comment + Vercel comment). **#839 merged** (docs(intel): sync STATE — #838 merged, main CI green on 9d0abc24; squash `cc181dfd`, 00:04 CST); HEAD is now `cc181dfd`. **Main CI is GREEN on the new HEAD too** (CI run 46114984670, push, 00:05 CST, on `cc181dfd`: checks/database/sbom/history/changes success; Supabase Preview failure = standing; secret scan run 46114984695 + SBOM run 46114984763 success) — resolves the not-yet-visible item the 23:54 run left open. **#831's base is now 7 merges behind main** (`f37167b6`, `7e1d806d`, `3fff05d3`, `a552c107`, `fa874939`, `9d0abc24`, `cc181dfd`); its head `3f5fdd6c` is still green on all checks, re-verified this run (checks/gate/risk/conventional/history/changes success, database skipped, GitGuardian success, Supabase Preview skipped; mobile-audit PASSED, run 46088739634) — merge is the pooling session's call; the branch needs main merged in first. **#837's base `fa874939` is now 2 merges behind main; #835's base `a552c107` is now 3 behind** — both still green on CI + audit, re-verified this run; risk/high, RULES 11 review still gates each merge (no API review recorded on either PR). Two more issue_comment-triggered Claude review runs on main at ~00:02–00:03 CST (46114782261, 46114870727) completed success with no review recorded on any open PR — observation only, no action, the same pattern as the 23:00–23:01 pair. Open queue still FOUR: #837 + #835 + #831 + #784 (PAUSED). No new e2e/drift runs — nightly e2e still the fourteenth (run 46004453288, 21 tests); #731 open, 26 comments, unchanged. No new failure mail since the 16:48:07 CST drift mail; no new GitGuardian mail since Nov 25. Newest GitHub mail 00:03 CST (#839 risk comment + Vercel comment). **#840 merged** (docs(intel): sync STATE — #839 merged, main CI green on cc181dfd; squash `c53e248b`, 01:00 CST); HEAD is now `c53e248b`. **Main CI is GREEN on the new HEAD too** (CI run 46119188333, push, 01:00 CST, on `c53e248b`: checks/database/sbom/history/changes success; Supabase Preview failure = standing; secret scan run 46119188323 + SBOM run 46119188357 success) — resolves the in-progress item the 00:54 run left open. Agent status run 46122463153 (scheduled, 01:42 CST) completed success on `c53e248b`. **#831's base is now 8 merges behind main** (`f37167b6`, `7e1d806d`, `3fff05d3`, `a552c107`, `fa874939`, `9d0abc24`, `cc181dfd`, `c53e248b`); its head `3f5fdd6c` is still green on all checks, re-verified this run (checks/gate/risk/conventional/history/changes success, database skipped, GitGuardian success, Supabase Preview skipped; mobile-audit PASSED, run 46088739634) — merge is the pooling session's call; the branch needs main merged in first. **#837's base `fa874939` is now 3 merges behind main; #835's base `a552c107` is now 4 behind** — both still green on CI + audit, re-verified this run; risk/high, RULES 11 review still gates each merge (no API review recorded on either PR). Three issue_comment-triggered Claude review runs on main at ~00:58–01:00 CST (46119044217, 46119136554 success; 46119041797 cancelled) completed with no review recorded on any open PR — observation only, no action, the same pattern as the 23:00–23:01 and 00:02–00:03 pairs. Open queue still FOUR: #837 + #835 + #831 + #784 (PAUSED). No new e2e/drift runs — nightly e2e still the fourteenth (run 46004453288, 21 tests); #731 open, 26 comments, unchanged. No new failure mail since the 16:48:07 CST drift mail; no new GitGuardian mail since Nov 25. Newest GitHub mail 00:59 CST (#840 risk comment + Vercel comment). **#841 merged** (docs(intel): sync STATE — #840 merged, main CI green on c53e248b; squash `3476f6ec`, 05:23 CST); HEAD is now `3476f6ec`. **⚠️ Main CI `database` job FAILED on the new HEAD** (CI run 46139639040, push, 05:23 CST, on `3476f6ec`: job 140962515099, 05:23–05:24 CST — `supabase db start` failed to bind host port 54322, 'address already in use', the exact signature of the flakes on `859eb7a8` (run 45948105421) and `815dbd82` (run 46030238576); third occurrence. The job log also shows repeated 'Error response from daemon: error from registry: Data limit exceeded' during image pulls — new observation, possibly a contributing factor. `checks` still in progress at run end; secret scan run 46139639068 + SBOM run 46139639083 success; Supabase Preview failure = standing. The sweep token cannot re-run failed jobs (no Actions write — 404, established Nov 27); the re-run needs the GitHub UI. **#831's base is now 9 merges behind main** (`f37167b6`, `7e1d806d`, `3fff05d3`, `a552c107`, `fa874939`, `9d0abc24`, `cc181dfd`, `c53e248b`, `3476f6ec`); its head `3f5fdd6c` is still green on all checks, re-verified this run (checks/gate/risk/conventional/history/changes success, database skipped, GitGuardian success, Supabase Preview skipped; mobile-audit PASSED, run 46088739634) — merge is the pooling session's call; the branch needs main merged in first. **#837's base `fa874939` is now 4 merges behind main; #835's base `a552c107` is now 5 behind** — both still green on CI + audit, re-verified this run; risk/high, RULES 11 review still gates each merge (no API review recorded on either PR). One more issue_comment-triggered Claude review run on main at ~05:23 CST (46139673132 success) completed with no review recorded on any open PR — observation only, no action, the same pattern. Open queue still FOUR: #837 + #835 + #831 + #784 (PAUSED). No new e2e/drift runs — nightly e2e still the fourteenth (run 46004453288, 21 tests); #731 open, 26 comments, unchanged. Drift green (dispatch run 46078889053); migration line through `20261127000200` still holds (163 files). No new failure mail yet (the CI run is still in progress, so the failure mail has not landed); no new GitGuardian mail since Nov 25. Newest GitHub mail 05:22 CST (#841 risk comment + Vercel comment). **#842 merged** (docs(intel): sync STATE — #841 merged, main CI database flake on 3476f6ec; squash `8be62436`, 05:29 CST); HEAD is now `8be62436`. **Main CI is GREEN on the new HEAD too** (CI run 46140107071, push, 05:29 CST, on `8be62436`: checks/database/sbom/history/changes success; Supabase Preview failure = standing; secret scan run 46140107014 + SBOM run 46140107091 success) — resolves the in-progress item the 05:31 run left open. The `database` job passed on `8be62436`, so the port-54322 flake on `3476f6ec` (CI run 46139639040, job 140962515099; failure mail 05:28:57 CST) is superseded by the new HEAD's green run, and the blocked re-run is now moot (the sweep's token carries Contents + Pull requests only, no Actions write — the re-run endpoints 404). **#831's base is now 10 merges behind main** (`f37167b6`, `7e1d806d`, `3fff05d3`, `a552c107`, `fa874939`, `9d0abc24`, `cc181dfd`, `c53e248b`, `3476f6ec`, `8be62436`); its head `3f5fdd6c` is still green on all checks, re-verified this run (checks/gate/risk/conventional/history/changes success, database skipped, GitGuardian success, Supabase Preview skipped; mobile-audit PASSED, run 46088739634) — merge is the pooling session's call; the branch needs main merged in first. **#837's base `fa874939` is now 5 merges behind main; #835's base `a552c107` is now 6 behind** — both still green on CI + audit, re-verified this run; risk/high, RULES 11 review still gates each merge (no API review recorded on either PR). One more issue_comment-triggered Claude review run on main at ~05:29 CST (46140145283 success) completed with no review recorded on any open PR — observation only, no action, the same pattern. Open queue still FOUR: #837 + #835 + #831 + #784 (PAUSED). No new e2e/drift runs — nightly e2e still the fourteenth (run 46004453288, 21 tests); #731 open, 26 comments, unchanged. Drift green (dispatch run 46078889053); migration line through `20261127000200` still holds (163 files). No new GitGuardian mail since Nov 25. Newest GitHub mail 05:28:57 CST (CI failure mail for main 3476f6e + #842 risk comment + Vercel comment). **#843 merged** (docs(intel): sync STATE — #842 merged, main CI green on 8be62436; squash `22e12c39`, 05:57 CST); HEAD is now `22e12c39`. **Main CI is GREEN on the new HEAD too** (CI run 46142309732, push, 05:57 CST, on `22e12c39`: checks/database/sbom/history/changes success; Supabase Preview failure = standing; secret scan run 46142309659 + SBOM run 46142309663 success) — resolves the not-yet-visible item the 05:54 run left open. **Nightly e2e: the fifteenth run FAILED** (run 46144406947, schedule, 06:23 CST, on `22e12c39`: all five shards failed, 26 tests — 4 + 7 + 5 + 4 + 6, up from 21 in the fourteenth). Same core specs as the fourteenth, plus new failures (`guides`, `breakdown-categories-phone`, `island-call`, `script-formats`, `brief`, `global-chords` Ctrl K now hard-failing); `view-as` (part 3) and `admin-actions` Settings/search passed this run. The `accessibility` failure is the same deterministic defect as the fourteenth — the "Write a post" link to `/admin/hub`, contrast 1.55:1 — and the sweep shipped a one-line fix for it: **#844 merged** (fix(a11y): underline the Write a post link; squash `ef3ff0b1`, 07:14 CST; risk/medium; CI run 46147648669 + mobile-audit run 46147648612 green; the gate first failed on a `not-run-claims` wording in the PR body — the body said the nightly "does not run on PRs" — reworded and the gate re-ran green, run 46148268393). The fix's e2e effect is confirmed only by the next scheduled nightly run; the follow-up is tracked on #731. The sweep posted the fifteenth-run diagnosis on #731 (comment 7239655996). Shards 1 and 4 show 18 `Error response from daemon: error from registry: Data limit exceeded` lines each during image pulls — the same signature as the main-CI database flake on `3476f6ec` — but the stack still started and shards 2/3/5 failed with zero such lines, so it does not explain the failures. #731 open, 32 comments (5 new bot comments + the sweep diagnosis). **#831's base is now 12 commits behind main** (compare API, against `ef3ff0b1`); **#837's base `fa874939` 7 behind; #835's base `a552c107` 8 behind** — all three still green on CI + audit, re-verified this run; risk/high still gates #837/#835 (no API review recorded on either PR). Merge is each session's call; #831 needs main merged in first. Four more issue_comment-triggered Claude review runs on main (~07:03–07:04 CST, 46147653377 success, 46147649234 cancelled, 46147684165 skipped, 46147768339 success) completed with no review recorded on any open PR — observation only, no action, the same pattern. Open queue still FOUR: #837 + #835 + #831 + #784 (PAUSED). Drift green (dispatch run 46078889053); migration line through `20261127000200` still holds (163 files). Gmail triage did NOT run this run — the Gmail connector returned rate-limited (`connector_rate_limited`, terminal for the attempt), so no new mail was checked; newest mail on record is still 05:28:57 CST; no new GitGuardian mail since Nov 25. **#845 merged** (docs(intel): sync STATE — #843 merged, #844 fix merged, main CI green on 22e12c39, 15th e2e failed; squash `05873cfe`, 07:20 CST); HEAD is now `05873cfe`. **Main CI is GREEN on the new HEAD too** (CI run 46149173666, push, 07:20 CST, on `05873cfe`: checks/database/sbom/history/changes success; Supabase Preview failure = standing; secret scan run 46149173631 + SBOM run 46149173625 success) — resolves the not-yet-visible item the 06:54 run left open. **#831's base is now 13 commits behind main** (compare API, against `05873cfe`); **#837's base `fa874939` 8 behind; #835's base `a552c107` 9 behind** — all three still green on CI + audit, re-verified this run; risk/high still gates #837/#835 (no API review recorded on either PR). Merge is each session's call; #831 needs main merged in first. Three more issue_comment-triggered Claude review runs on main (~07:18–07:20 CST, 46149088197 success, 46148972347 success, 46148970459 cancelled) completed with no review recorded on any open PR — observation only, no action, the same pattern. Open queue still FOUR: #837 + #835 + #831 + #784 (PAUSED). No new e2e/drift runs — nightly e2e still the fifteenth (run 46144406947, 26 tests); #731 open, 32 comments, unchanged. Drift green (dispatch run 46078889053); migration line through `20261127000200` still holds (163 files). Gmail triage ran again this run — the rate limit from the 06:54 run is cleared; newest mail 07:19:07 CST (#845 risk comment + Vercel comment); no new failure mail since the 05:28:57 CST CI mail for 3476f6ec (superseded); no new GitGuardian mail since Nov 25. **#846 merged** (docs(intel): sync STATE — #845 merged, main CI green on 05873cfe; squash `5e33f5d7`, 08:03 CST); HEAD is now `5e33f5d7`. **Main CI is GREEN on the new HEAD too** (CI run 46152663279, push, 08:03 CST, on `5e33f5d7`: checks/database/sbom/history/changes success; Supabase Preview failure = standing; secret scan run 46152663447 + SBOM run 46152663399 success) — resolves the not-yet-visible item the 07:54 run left open. **#831's base is now 14 commits behind main** (compare API, against `5e33f5d7`); **#837's base `fa874939` 9 behind; #835's base `a552c107` 10 behind** — all three still green on CI + audit, re-verified this run; risk/high still gates #837/#835 (no API review recorded on either PR). Merge is each session's call; #831 needs main merged in first. One more issue_comment-triggered Claude review run on main (~08:03 CST, 46152647938 success) completed with no review recorded on any open PR — observation only, no action, the same pattern. Open queue still FOUR: #837 + #835 + #831 + #784 (PAUSED). No new e2e/drift runs — nightly e2e still the fifteenth (run 46144406947, 26 tests); #731 open, 32 comments, unchanged. Drift green (dispatch run 46078889053); migration line through `20261127000200` still holds (163 files). Gmail triage ran again this run — newest mail 08:02:01 CST (#846 risk comment + Vercel comment); no new failure mail since the 05:28:57 CST CI mail for 3476f6ec (superseded); no new GitGuardian mail since Nov 25. **#847 merged** (docs(intel): sync STATE — #846 merged, main CI green on 5e33f5d7; squash `6baf9cca`, 09:01 CST); HEAD is now `6baf9cca`. **Main CI is GREEN on the new HEAD too** (CI run 46157677765, push, 09:01 CST, on `6baf9cca`: checks/database/sbom/history/changes success; Supabase Preview failure = standing; secret scan run 46157677727 + SBOM run 46157677772 success) — resolves the in-progress item the 08:54 run left open. **Drift GREEN on a new scheduled run** (run 46160851962, 09:37 CST, on `6baf9cca`: success) — the dispatch-run fingerprint retires. **#831's base is now 15 commits behind main** (compare API, against `6baf9cca`); **#837's base `fa874939` 10 behind; #835's base `a552c107` 11 behind** — all three still green on CI + audit, re-verified this run; risk/high still gates #837/#835 (no API review recorded on either PR). Merge is each session's call; #831 needs main merged in first. Three more issue_comment-triggered Claude review runs on main (~08:59–09:01 CST, 46157487996 cancelled, 46157490601 success, 46157645215 success) completed with no review recorded on any open PR — observation only, no action, the same pattern. Open queue still FOUR: #837 + #835 + #831 + #784 (PAUSED). No new e2e runs — nightly e2e still the fifteenth (run 46144406947, 26 tests); #731 open, 32 comments, unchanged. #820 (nightly-review) open, 0 comments, unchanged. Drift green (schedule run 46160851962); migration line through `20261127000200` still holds (163 files). Gmail triage ran again this run — newest mail 09:00:18 CST (#847 risk comment + Vercel comment); no new failure mail since the 05:28:57 CST CI mail for 3476f6ec (superseded); no new GitGuardian mail since Nov 25.


## Handoff of 2026-12-12 (moved 2026-12-14)

1. **Handoff, 2026-12-12 (main `6ee8348`, #1128).** Everything merged is on `main`; each PR has its note in `sessions/` and `git log` is the full list. Dec 10–12 merged the design waves 1a–3, Studio IA, the island 3.69 slices, the loading system 3.68, the ScriptOS 3.70 start, undo 3.60 and the audit fixes (#1121, #1124, #1128) and split screen slice 5 (#1123). Since merged: #1134 island loadouts (3.69) and #1135 omitted scenes out of role counts (3.65). Also merged since: #1136 and others (see `git log`). **Open PRs:** see GitHub; this refresh rode on #1140. **Open issues:** #1091 `e2e-red` (scheduled journeys, failing since Dec 10) and #1099 `smoke-red` (smoke core, failing since Dec 11): these come before the backlog (RULES), and neither is reproduced yet; #1107 the nightly review; #316 agent status. **CI on main** was red after every merge Dec 10–12 from one cause: `check-sessions` did not exempt Dependabot's `build(deps-dev)` commits (#1075); fixed with this refresh. **Production and staging match `main` through `20261213120000`** (`20261213120000_ui_prefs_keymap` applied to production then staging and verified 2026-12-13; earlier applied via the Supabase connector 2026-12-12, `000100` at 09:54Z, `000200` at 10:27Z, `100000` (#1136) after it merged, and `110000` (Run D D6 cut kinds, #1174) applied to production then staging and verified 2026-12-12; push drift runs that ran before an apply fail: dispatch `production-drift.yml` to confirm). **Run D D2–D7 shipped 2026-12-12, main `8c214d2`** (#1154, #1170, #1172, #1173, #1174, #1175). The migration history up to 2026-12-09 is in [STATE-history.md](STATE-history.md).
