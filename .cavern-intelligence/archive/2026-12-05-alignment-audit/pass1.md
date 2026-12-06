# Pass 1 audit: written log vs code
Checkout: /tmp/wt-audit at origin/main `ac09d3b6` (Sat 2026-12-05). Nothing in the repo was edited.
Notes dir: `.cavern-intelligence/sessions/` (724 files; 576 dated 2026-11-01 or later, 147 earlier).

Method, said honestly:
- **Mechanical (checked, whole set):** for all 576 notes since 11-01, every backticked file path, every bare `*.spec.ts` / `*.test.ts(x)` / `*.tsx` / `*.ts` name, every 14-digit migration id, every "table/function/view `x`" claim, every backticked `/route`, and every backticked snake_case or camelCase identifier was looked up in `git ls-files` and the code corpus (lib, components, app, supabase, e2e, scripts, tests). Scripts: `/tmp/audit/chk.py`, `chk2.py`. The 147 older notes got the path check only.
- **Semantic (checked, sample):** I read about 25 of the newest and mid-range notes, and the `backlog-detail.md` items listed below, and grepped the code for what they say. I did not read all 724 notes line by line. I did not run any test, build or spec, so "code exists" never means "code passes".
- The claims check shows the session notes are very reliable. The drift is in the standing docs (STATE.md, 3.56, 3.58, 4.6), which still list as open what later notes record as built.

---
## A. Claims the code does not back

Of 576 notes: 36 had a path that did not resolve and 62 an identifier that did not. After reading each, **no note claims something built that is missing from the code.** What is left is superseded or removed, plus two doc defects.

### A1. Notes that name a file that is gone, where the note does not say so (checked)
These notes describe things a later PR removed. Nothing in the note says "since removed", and the removal is only in a later note.
1. `sessions/2026-11-26-thin-landing.md` (lines 33, 43): claims `components/landing/ClosingCta.tsx` and `ClosingCta.test.tsx`. Both are gone. Deleted in `fa0d35d7` "landing closing section removed (#785)". `2026-11-26-owner-annotations.md` says "no longer rendered" but not that it was deleted.
2. `sessions/2026-11-22-studio-project-strip.md`: claims `lib/os/studio-project-strip.test.ts` (3 tests pass). The file is gone and `git grep studio-project-strip` finds nothing in code. It was deleted in `bb697694` "revert the studio tab-row fold (#762)". The feature in the note ("Active project" select moved into the tab bar) was reverted. No note records the reversal.
3. `sessions/2026-11-21-compare-versions.md` and `2026-10-28-editor-work-replayed-on-main.md`: claim `lib/scriptos/version-diff.ts`. It does not exist. The 11-21 note says it is replaced by `lib/scriptos/compare.ts` (exists). The 10-28 note is stale, not wrong.
4. `sessions/2026-11-10-cavern-corner-dive.md`: claims `lib/cavern/dive.ts`, `diveSound.ts`, `components/shell/cavernDive.ts`. All gone. `2026-11-18-cavern-rebuild.md` records "Scrapped: the first-person Dive". Superseded by a note, which is fine.
5. `sessions/2026-11-22-casting-sheet.md` says the old pop-up export is gone, and `lib/casting/export.ts` is absent. The note's own claim matches. `2026-11-22-print-kit-stragglers.md` records `lib/characters/export.ts` and `lib/world/export.ts` as deleted. They are absent. OK.
6. `sessions/2026-11-07-phone-editor.md`: claims component `PhoneElementBar`. Not in code. It was renamed or replaced by `components/editor/PhoneToolStrip.tsx` (`2026-11-07-phone-tool-strip.md`, #448 replaced #444's element strip). Superseded.
7. `sessions/2026-11-30-b4-halfbuilt.md` records removal of `CharacterDepthPanel`, `ArcTimeline` and `useEditUndo`. All three are absent. Matches. (`2026-10-11-editor-page-apart-1.md` still names `components/editor/useEditUndo.ts`.)
8. `sessions/2026-12-05-wrap-into-daily-reports.md` says `WrapView` and `WrapFromDays` are gone, with the `wrap` view id kept. Code agrees: `ProductionTab.tsx:145` redirects `wrap` to `reports` and line 282 shows the label "in Production reports". OK.

### A2. Wrong name or path in a note (checked)
1. `sessions/2026-10-18-reactions-hardening.md:5`: names `supabase/migrations/20261018000000_reactions_hardening.sql`. The real file is `20261018000100_reactions_hardening.sql`. Off by one id.
2. `sessions/2026-11-01-ad-export.md` and `2026-11-28-stale-doc-cleanup.md`: name `lib/ad/exportPdf.ts`. It never existed on main. The 11-28 note itself records this as a header error fixed in `lib/ad/export.ts`. The 11-01 note was never corrected.
3. `sessions/2026-11-21-deep-brain-previous-draft.md`: links `sessions/2026-11-21-retroactive-649-590.md`. The link resolves (the file exists). False alarm from a relative path. Likewise `2026-12-03-pool-caps-backlog.md` links `2026-12-03-backlog-sync-nov26-specs.md`, which exists.
4. `sessions/2026-11-26-sweep-state-sync-2054.md:21` cites `hidden_files/brief-format-coverage-audit.md`. No `hidden_files/` directory in the repo. It says "not in the backlog", so it points at something that lives outside git. Unverifiable.

### A3. Claims that contradict later code or docs (checked)
1. `2026-11-17-drop-scenes-cast-list.md` says `scenes.cast_list` is dropped. True in the DB (`20261117200000_drop_scenes_cast_list.sql`). `lib/studio/scene-sync.ts:46` still has a `cast_list` field on the plan row, but it is the script's cue sent to `sync_script_scenes`, not a column. Consistent.
2. `2026-11-05..11-10` notes list the Nov-04 prototype `/projects/[id]/moodboards` (`2026-11-10-creative-tools.md:17`). The route does not exist. The note says it was removed. Fine.

### A4. Not checked
- Numeric claims ("573 files", "12 tests", etc.), screenshots and "looked at in a browser" claims. Cannot be checked from code.
- The 147 pre-11-01 notes beyond file paths. Those paths: 18 notes unresolved, 14 of them `plans/` or `bible/` links written relative to `.cavern-intelligence/`. The rest are `reactions_hardening` (A2), `useEditUndo` and `version-diff` (above), `app/auth/page.tsx` (a route that has since moved) and `e2e/keyboard-audit.json` (not checked).

---
## B. Code with no log

### B1. Migrations (checked, all 186)
Every migration is mentioned in the docs by 14-digit id or by its name. Exactly 5 files have neither the id nor the full name anywhere in sessions, backlog-detail, STATE, STATE-history, plans, bible or archive:
- `20260926010000_studio_media.sql` (creates `public.media`, `scene_media`, `character_media`, `get_shared_lookbook`, `get_published_media`). Mentioned by its tables elsewhere; it is an early Sep-26 file.
- `20261027204733_film_graph_ambiguous_names.sql` (view `film_graph_ambiguous_names`). Covered by `sessions/2026-10-27-film-graph-ambiguity-report.md`, `film-graph-spec.md` and `database-and-security.md` by object name.
- `20261027214814_activity_feed_shaper_audience.sql` (policy `activity view` on `activity_feed`). The only trace is the word "shapers" in other docs. No note cites it. **This is the one genuinely unlogged policy change.** Quote: "Keep paperwork activity visible only to shapers".
- `20261127000410_character_arcs.sql` and `20261127000420_character_relationships.sql`: tables `character_arcs` and `character_relationships` are named in the 11-28 notes and in 4.8, so these two are logged by table, only the ids are bare in STATE as `410`/`420`.

Helper objects whose names appear nowhere in the docs (low value): `internal.activity_project_id`, `internal.path_project_id`, `push_notification` (in `20261008010000_web_push`), `portfolio_pin_limit` (`20261108110000`), `post_items_step_stays` (`20261129000500`), `call_sheets_number_frozen` and `shoot_days_number_frozen` (`20261129000600`).

The one filename oddity: `20261015_timesheets_guard_sync.sql` has an 8-digit prefix, not 14. All other 185 have 14. It is mentioned in docs.

### B2. App routes (checked, 55 `page.tsx`, plus all `route.ts`)
- Every route is mentioned in the bible, `routing-and-surface.md`, a note or a plan, except **`app/(public)/sign/[token]/page.tsx` (`/sign/<token>`)**. It is in no bible page and not in `routing-and-surface.md`. The only mention is one sentence in a session note (the "send for signature" note, around merged-lines 6277 of the concatenated docs). The public signing page is a public, unauthenticated surface, so it deserves a bible entry in `08-public.md`.
- All `route.ts` API routes are mentioned somewhere.

### B3. e2e specs (checked, 183 files)
- 20 specs are not named by filename in any note, bible page or backlog item. 19 are named by their stem (feature name); the stems below are only generic words, so check by hand if it matters: `admin-channel-presets`, `admin-crafts`, `announcements`, `availability`, `brief`, `community-page`, `credits`, `cut-notes`, `fdx-export`, `guides`, `home-page-crash`, `install`, `login-smoke`, `onboarding`, `phases`, `real-data`, `route-smoke`, `suspend-user`, `writing-loop`.
- **`e2e/call-sheet-safety.spec.ts`**: zero mentions of the stem `call-sheet-safety` in any doc (the feature itself, "call sheet safety", is documented).
- The most thinly logged by name (1 to 2 mentions): `admin-channel-presets.spec.ts` (1), `real-data.spec.ts` (1), `writing-loop.spec.ts` (1), `login-smoke.spec.ts` (2), `cut-notes.spec.ts` (2), `admin-crafts.spec.ts` (2).
- Not checked: whether the specs are in the nightly shards, whether they still pass.

---
## C. Stale backlog and handoff text (the part with real findings)

Format: quoted line, then evidence.

### C1. STATE.md `Resume here`, item 1 (stale, checked)
Quote (STATE.md line 12): "**What is real and unbuilt** is BACKLOG 3.56 ... Largest value needing nothing outside: money slice 2 and 4 (rates × days, currency and tax), comparing versions slice 2 (review mode into a draft), interchange (FDX notes and page breaks, Highland and Celtx import), offline (download a project, per-document sync), the other context notifications (3.53)."
The same sentence is in `backlog-detail.md` 3.56 line 143. Evidence that parts are built:
- money slices 2 and 4: `supabase/migrations/20261203000200_money_rates_currency_tax.sql`, `lib/studio/labour.ts`, `lib/supabase/budget-labour.ts` (`syncLabourLines`), `components/studio/production/LabourSection.tsx`, `lib/supabase/tax-profiles.ts`; notes `2026-12-03-money-migration.md`, `2026-12-03-pool-brain-brief-money.md`.
- review mode: `components/editor/ReviewChanges.tsx`, spec in `e2e/compare-versions.spec.ts`; backlog 4.12 says "Review mode built 2026-12-05".
- Highland import: `lib/scriptos/highland.ts` (+ test), `e2e/editor-highland-import.spec.ts`; note `2026-12-05-highland-import.md`. Celtx: `git grep -i celtx` finds nothing, so Celtx is still open.
- offline "download a project": `lib/offline/keep.ts`, `components/projects/KeepOffline.tsx`, `e2e/keep-offline.spec.ts` (built 2026-12-05). Per-document sync status is still open (4.13 "To add").
- FDX notes and page breaks: still open (4.9 says "Not yet real").
Also STATE line 9-10 says "Open queue now ELEVEN (#920 ...)" and "HEAD `0165926`" (Dec 4); main is now `ac09d3b6` and the open PR numbers are in the 980s. Line 14 does carry a later Dec 5 update, so the item is internally two-faced.

### C2. backlog-detail.md 3.56 "The plan-versus-code audit" (stale lines, checked)
- Quote: "Largest value needing nothing outside ... money slice 2 and 4 ... comparing versions slice 2 ... interchange (... Highland ...) ... offline (download a whole project ...)". See C1: four of the five themes are built or partly built.
- Quote: "Sound (plans 17, 18): no editor-to-scene deep link (`?scene=` is not read)". **Contradicted:** `app/(suite)/editor/page.tsx:842` reads `new URLSearchParams(window.location.search).get('scene')` and jumps to it (lines ~843-850). The "Read from here" half was not checked.
- Quote: "Editor (plan 2): `app/(suite)/editor/page.tsx` is 1,314 lines and has none of the planned hooks". File is now 1,373 lines. Hooks `useScriptDocument`, `useScriptSelection`, `useEditorPanels`, `useFilm` still absent (`git grep` empty), so that part is still true.
- Still true (checked): no `useScriptDocument` etc.; `ENTITY_KINDS` in `lib/film/links.ts:11` omits `deliverable`, `ad_reference`, `brand_rule` that the DB check allows (`20261031000800_ad_copywriting.sql:10`); no `e2e/*cavern*` spec; portfolio has no view counts and no cover upload; `cast_list_backup` drop still pending.

### C3. backlog-detail.md 4.6 "Budget and money" `To add` (stale, checked)
Quote: "**To add**: cash flow by shoot day (it is by week only), labour in the over-budget alert (it counts expenses only); cast and crew day rates × days (Day out of days exists); location costs from Locations; equipment rental; invoices; **currencies (none today — every amount is plain dollars) and tax jurisdictions**; a true `.xlsx` ..."
Evidence against: `20261203000200_money_rates_currency_tax.sql` (header: "Money slices 2 and 4 (wishlist 4.6): rates x days, currencies and tax"; `projects.currency`, `project_crew.day_rate`, `crafts.default_day_rate`, tax profiles), `lib/supabase/tax-profiles.ts`, `lib/studio/labour.ts`, `LabourSection.tsx`. 4.6 has no "Built 2026-12-03" paragraph at all; the build is recorded only in 3.60 (`syncLabourLines`) and the two 12-03 notes. Day rates × days and currency/tax should be struck from the `To add` line, and a "Built" paragraph added. Whether the UI for currency and tax is complete was not checked (only that wrappers and migration exist).

### C4. backlog-detail.md 3.58 "The Nov 26 spec set" (stale bullets, checked)
The section says built items are "not recorded as open" but then lists these as open:
- **A0 Queue-first home**: built. `sessions/2026-12-04-admin-queue-home.md` ("WAITING ON YOU: five ..."), `app/(suite)/admin/page.tsx`.
- **B0 The needs-read, B1 ranking and decision rules, B2 island controls, B3 per-project picture**: built or substantially built. `2026-12-03-brain-shared-read.md`, `2026-12-03-brain-decisions-migration.md` (`20261203000300_brain_decisions.sql`), `2026-12-04-brain-suggestion-lane.md`, `2026-12-04-hub-leads-with-the-brain.md`; code `components/projects/hub/useProjectBrain.ts`, `ProjectCavern.tsx`, `components/studio/BrainIslandControls.tsx`. Not checked: whether each done-when in the bullets holds (for example "dismissals feed back").
- **J2 Rate tells the truth**: built. `20261203000100_jobs_rate_type_daily.sql`, `lib/supabase/jobs.ts` `rateLabel`, `components/jobs/PostModal.tsx`, `JobCards.tsx:161`. Not checked: the "board can filter by rate shape" half.
- **P0 grouping** is already recorded inline as "Grouping built 2026-12-04". OK.
- Still open (checked by absence): G4 beat sync (`git grep audio-analysis` empty), S2 "no music yet" (empty), J3 thin extraction (`useJobsBoard`, `JobsTopBar`, `RoleFilter`, `MyJobsPanel` not in `components/jobs`), the kit pieces `SegmentedControl`, `FilterChips`, `SearchField` (not in `components/ui/`), P1 compact ToolHeader (no phone branch in `ToolHeader.tsx`).

### C5. backlog-detail.md 4.15 Casting (internally contradictory, checked)
Quote: "**Left:** photos on a candidate, audition scheduling into the call-sheet machinery." A few lines later the same item says "Slice 2 built 2026-11-28: library photos on a candidate (`casting_candidate_photos`) and the audition day, a kind of call sheet (`casting_audition_days` / `casting_audition_slots`)". Migrations `20261127000300` and `...310` exist. The first "Left" line is stale; only "a candidate attaching their own photos" remains.

### C6. backlog-detail.md 3.57 duplicate number (checked)
Two different items use `### 3.57`: line 126 "One path: the Brief and the Guide ..." and line 510 "Owner alerts: fewer rows read per load". `BACKLOG.md` index therefore has 3.57 twice. Cross-references to "3.57" are ambiguous (the 12-04 notes mean the first).
Also line 126 (3.57 One path): "**Next:** slice 1, steps that prove themselves (a migration extending `phase_signals`, solo ...)". Slice 1 shipped: `20261204000200_guide_steps_prove_themselves.sql` and `sessions/2026-12-04-guide-steps-prove-themselves.md`. The line is stale. Its "Done-when" (Brief and Guide as one Path panel) is not met (`git grep "Path panel"` empty).

### C7. Open items that the code confirms are still open (checked, so they are NOT stale)
- 3.55: shoot-soon permit key is `(project_id, location_id, shoot_date)` in both `20261123000300` and `20261129000200` (no `day_number` in the key); `baseContent` in `lib/scriptos/sync.ts:233/275` is only assigned from saved state, never advanced after reconcile; no `release_after` column or code anywhere; `lib/ui/grain.ts:59/67` still swallows `localStorage` errors silently; `MAX_EDITS` window in `lib/scriptos/array-diff.ts` present. The EcosystemTaskbar back link: `components/shell/EcosystemTaskbar.tsx:740` calls `closeTopOverlay()` before the modifier check at line 742, so the Cmd/Ctrl-click bug is still there.
- 4.5 items (3) expiry sent from the browser: `lib/studio/api.ts:905` inserts `expires_at: expiresAt` computed client-side. Still open.
- 4.8 per-direction relationship kinds, 4.9 FDX notes/page breaks (`Not yet real`), 4.12 `script_versions`: dropped in `20260926030000_privacy_and_integrity.sql:293` and not recreated (the `20261205000200` file holds `internal.deleted_draft_versions`, a different table). Open items hold.
- 3.60 (undo) is fully recorded with later notes; the `20261205000200` restore migration exists.

### C8. Not checked
Backlog items 3.1, 3.13, 3.14, 3.15, 3.16, 3.18, 3.20-3.22, 3.25-3.28, 3.33, 3.34, 3.35-3.52 (except what is quoted above), 4.2, 4.3, 4.4, 4.7 beyond multicursor/snippets, 4.10, 4.11, 4.14, 3.59, 3.61. These are long, mostly owner-side or design items and I did not test them against code. The `plans/` directory (30 plans) was used only as link targets. The two bible audits and `archive/` were searched only for mentions.

---
## Fix list in priority order (suggested)
1. STATE.md line 9-13 and `backlog-detail.md` 3.56 line 143: strike money 2/4, review mode, Highland, keep-offline; refresh the HEAD and queue line.
2. 4.6 `To add`: strike day rates × days and currency/tax; add a Built paragraph pointing at `20261203000200` and the two 12-03 notes.
3. 3.58: mark A0, B0-B3, J2 built; renumber the second 3.57 (suggest 3.62).
4. 4.15: delete "photos on a candidate, audition scheduling" from the first Left line.
5. 3.57 One path: replace "Next: slice 1" with "slice 1 built (20261204000200); next slice 2".
6. 3.56: drop "`?scene=` is not read".
7. Add `/sign/[token]` to `bible/08-public.md` and `routing-and-surface.md`.
8. Add a one-line note for `20261027214814_activity_feed_shaper_audience.sql`.
9. Footnotes in `2026-11-26-thin-landing.md`, `2026-11-22-studio-project-strip.md`, `2026-10-18-reactions-hardening.md` ("since removed" / correct id).
