# Pass 4-B audit (checkout /tmp/wt-audit, HEAD 6136f95f; read-only; nothing run, so "exists in tree" is not "passes")
Items: 3.55 3.60 3.61 3.39 3.40 3.1 3.33 3.34 3.18 3.32 3.20 3.21 3.22 3.13 3.14 3.15 3.16 3.59 3.62

## 3.55 (merge review leftovers)
- CONFIRMED-OPEN "Shoot-soon permit notice skips a second shoot day on the same date and location": `supabase/migrations/20261123000300_notice_shoot_soon_permit.sql` still `distinct on (d.project_id, l.id, d.shoot_date)`; `20261129000200_context_notices_slice_3.sql:220` still keys `location_id::text || ':' || shoot_date::text`, no day_number in key (grepped both).
- CONFIRMED-OPEN "Reconcile never advances baseContent": `lib/scriptos/sync.ts` assigns `baseContent` only at 73 and 233, never after `reconcileScriptText` (275).
- PARTIAL "permanent save error closes the send gate": sync.ts 188-203 now retries up to 3 times (`saveRetries++ < 3`) and marks the script pending, but there is still no toast (no "toast" in sync.ts). Backlog wording "retry on a timer" half done; toast part open.
- CONFIRMED-OPEN character warnings: `components/editor/CharacterWarnings.tsx` `useDismissedWarnings` calls `writeDismissed` with no failure toast; `lib/scriptos/warning-dismissals.ts` is localStorage only (try/catch swallow).
- CONFIRMED-OPEN `lib/split/pair.ts` 25/30 localStorage only, write error swallowed. CONFIRMED-OPEN `lib/ui/grain.ts` 59/67 `catch {}`.
- CONFIRMED-OPEN back link modifier click: `components/shell/EcosystemTaskbar.tsx:740` calls `closeTopOverlay()` before the metaKey/ctrlKey check at 742; `components/mobile/MobileTabBar.tsx:270` has no modifier check at all.
- CONFIRMED-OPEN held-push worker: `git grep release_after|held_until` finds nothing; `lib/push/dispatch.ts releaseHeld` (93-) still selects `push_skipped='quiet-hours'` rows per user, no due-time column.
- CONFIRMED-OPEN `lib/scriptos/array-diff.ts:19` `trace.push(v.slice(0))` copies the whole frontier per step.
- CONFIRMED-OPEN `lib/scriptos/format-export.ts:205` `proseArticleDoc` still filters every later text block equal to the lead (`b.text === lead`).
- CONFIRMED-OPEN SceneGutter: `components/editor/SceneGutter.tsx:72` prints `$${Math.round(cost).toLocaleString('en-US')}`, no abbreviation; `lib/film/gutter.ts gutterLabel` unchanged.
- OWNER-ONLY / NOT CHECKED: Capture button look, Rainbow theme phone cost/contrast (`--mc-hue` animation still on root, `app/globals.css:1228-1234`), CourtListener value: `.perch/mcp.json:21` now reads `REPLACE_WITH_YOUR_OWN_COURTLISTENER_TOKEN` (placeholder in HEAD; history still holds the old value, rotation is owner-only).
- "Fixed in the same pass" list: NOT CHECKED individually.

## 3.60 (undo)
- BUILT (tree evidence): `lib/os/undo-rows.ts` (`undoableDelete`, `sweepHeldFiles`), `lib/os/undo.ts` (`pushUndo` with `onForget`), callers in AuditionDays, CastingBoard, BoardsPanel, MediaDetail, FinishingPath, BreakdownView, BudgetLines, LocationsView, MoneyView, OnSetView, PaperworkView, ScheduleVersions, PostTab, PromosTab, `components/editor/useScriptAnnotations.ts`; draft restore: `supabase/migrations/20261205000200_restore_draft_version.sql`, `lib/review/versions.ts:125`. Matches the "Built" lists. Not checked: call-sheet undo, look removal, labour-plan undo specifics.
- CONFIRMED-OPEN against "Done-when: no Studio or editor control that deletes says 'cannot be undone'": still present at `components/projects/hub/ProductionManager.tsx:166` ("Delete this task? This cannot be undone.") and `:177` (milestone), `components/studio/production/PaperworkView.tsx:230` and `components/studio/tabs/PostTab.tsx:344` (only for the intended not-undoable cases: signing request, resolved note). Other non-Studio: `app/(suite)/portfolio/manage/page.tsx:125`, `components/lounge/ChannelModals.tsx:196`, admin brief-questions. The hub task/milestone delete is the one real gap against the stated done-when (if the hub counts as Studio; UNCLEAR scope).
- Minor stale comment: `components/studio/production/useSettingsList.ts:125` says "this cannot be undone" though the confirm text says Ctrl/Cmd Z brings it back.

## 3.61 (scene as reference)
- CONFIRMED-OPEN / product call: no scene-to-scene link table. grepped migrations for scene_reference/scene_links: only baseline `scene_links` (asset links) and `scene_references` (concept assets); `scene_media` is the library link. Item is itself marked "ambiguous, confirm" = OWNER-ONLY decision.

## 3.39 (2026-11-07 audit)
- Mostly STALE-DONE as a work item (it is a pointer to `bible/audit-2026-11-07.md`):
  - H3 dead `false &&` sidebar: gone (`app/(suite)/editor/page.tsx:1144` is `showSidebar && !focusMode && !isMobile`; no `false &&`).
  - H1/H4/M1 shared hook: `components/studio/production/useSettingsList.ts` + `useSettingsList.test.tsx` exist; confirm via `useConfirm`.
  - M4 tests: `components/studio/production/settingsViews.test.tsx`, `useSettingsList.test.tsx` etc. exist.
  - M3 Dood: `DoodTable.tsx` takes `dood` from `dayOutOfDays` (`DoodTable.test.tsx`); `RevisionsView.test.tsx` exists.
  - H5 fixed per audit.
- CONFIRMED-OPEN / UNCLEAR: M6 `lib/scriptos/pdf-real-files.test.ts` header still says cases are synthetic and uses `renderPdfPages(generateScript())`: name still overstates; matches 3.20 item 2 (needs owner PDFs). H2 theme contrast and M8 `TheCavern` not checked (NOT CHECKED).
- Suggested replacement wording: "Done 2026-11 (the audit's High and Medium findings have fixes or tests; see `bible/audit-2026-11-07.md`). Left: M6 (the PDF test uses synthetic pages, see 3.20 item 2); contrast/theme re-check by the nightly accessibility run." (Owner of the doc should verify H2/M8 first; I did not.)

## 3.40 (governance)
- BUILT checks: `.github/workflows/gate.yml`, `claude-review.yml`, `scripts/check-state-freshness.mjs` + `.test.mjs` exist.
- CONFIRMED-OPEN: (a) autonomous Claude reviewer workflow posting the marker: `claude-review.yml` header says marker is posted by a session/worker via `scripts/claude-review.mjs`; no autonomous reviewer found. (b) PR-level browser job: ci.yml has no e2e job on PR (e2e is `e2e-scheduled.yml`); `mobile-audit.yml` runs on UI paths (not the accessibility/editor/Studio specs). Making `claude-review` / `mobile-audit` required = OWNER-ONLY (ruleset).
- UNCLEAR: the ruleset itself (GitHub setting) cannot be checked from the tree.

## 3.1 (advisories)
- OWNER/EXTERNAL / NOT CHECKED: depends on `npm audit` and upstream; no run allowed. Tree check: package.json "@vitest/coverage-v8" etc. unrelated. Still watch.

## 3.33 (co-writing)
- BUILT confirmed: `lib/scriptos/sync.ts`, `chunks.ts`, `send-gate.ts`(referenced), `cowriting.ts reconcileScriptText`, `broadcast.ts`, `e2e/editor-cowriting.spec.ts`, `e2e/editor-offline-merge.spec.ts`, `supabase/migrations/20261116000300_private_realtime_all.sql` (script_<uuid> topic policy). `scriptos-engine.md:51` states no conflict prompt remains; grep of editor for "keep mine/take theirs" finds only branch/compare merge UI (`MergeChunks.tsx`, `ScriptBranches.tsx`), so "conflict prompt is gone" holds.
- OWNER-ONLY / CONFIRMED-OPEN: the two-real-browser live check against the preview (iii) is a person's check; the cowriting spec 1-in-6 flake cannot be checked without running.
- Not checked: each unit test named.

## 3.34 (agent workflows)
- OWNER-ONLY: (a) run `backlog-to-issues.mjs --create` (script exists: `scripts/backlog-to-issues.mjs`), (b) enable Copilot agent, (c) `COPILOT_ASSIGN_PAT`, `AGENT_AUTOPILOT_ENABLED` (read by `.github/workflows/agent-autopilot.yml:19`), `PR_RISK_REQUEST_COPILOT` (`pr-risk.yml:38`), turning Copilot auto-review off.
- BUILT: `nightly-review.yml` (cron 37 7 * * *), `scripts/nightly-review-*.mjs`, `pr-risk.yml`, `agent-claude.yml`, `agent-status.yml`.
- CONFIRMED-OPEN "run checks when a PR is ready for review instead of every push": `ci.yml` `pull_request:` has no types filter and no draft/ready_for_review gating.

## 3.18 (film graph)
- BUILT (tree evidence): `lib/film/cast.ts`, `lib/film/card.ts`, `days.ts`, `gutter.ts`; migrations `20261102100000`/`20261126000100`/`20261127000800` series present; `20261117200000_drop_scenes_cast_list.sql` (backup in `internal.cast_list_backup`).
- STALE-DONE-ish (partial): backlog says "shoot days by `shoot_day_id` stays an owner design question" and "next in the audit: shoot days by shoot_day_id". Code: `scenes.shoot_day_id` column exists (migration `20261010010000_film_graph_days_and_places.sql`), `lib/film/days.ts:108` and `lib/film/card.ts:69/149` read by id with integer fallback, and `lib/film/studio.ts:42` writes it. But `lib/supabase/today.ts:161/162/193` and call sheets still read integer `shoot_day`. Verdict: UNCLEAR (mixed; integer column not dropped). Also `supabase/migrations/20261129000600_shoot_day_number_freeze.sql` implements the owner's 2026-11-29 renumber-until-issued decision (STATE mentions "day renumbering for the graph cutover" as owner call waiting; migration shows a decision was built): suggest wording "Day numbers renumber until a call sheet is issued, then freeze (`20261129000600`)". Verify against STATE.
- OWNER-ONLY/DATED: drop `internal.cast_list_backup` about 2026-12-17 (migration comment confirms backup exists; today 2026-12-05, not due).
- CONFIRMED-OPEN: E4 offline queue for editor row writes (grep lib/film and scriptos graph for queue: none); planned labour from who is called (owner decided: stays hours logged, so not an open item).
- Not checked: (c) entity card flags, mentions e2e specs, wardrobe sheet.

## 3.32 (ads/copy)
- BUILT confirmed in part: `lib/guides/workflows.ts` has Advertising (grep found `'Advertising'`), `lib/ad/campaign-print.ts` referenced, `e2e/ad-export.spec.ts` referenced (not individually verified). Flag name `ad_copywriting` not found in `lib/` by grep (UNCLEAR: may live in a flags table/migration). No open items listed except none; NOT CHECKED: client review, past-version picker.

## 3.20 (classifier/importer)
- Item 1 BUILT (not checked). Item 2 OWNER-ONLY: real PDFs; `lib/scriptos/pdf-real-files.test.ts` confirmed synthetic (header + `renderPdfPages`). "No classifier gap pinned" claim: `lib/scriptos/parser-gaps.test.ts` NOT CHECKED for `it.fails`.

## 3.21 (deep brain)
- BUILT confirmed in tree: `lib/scriptos/suite-priors.ts`, `override-anchor.ts`, `import-report.ts`, `knowledge.ts`, `languages.ts`, `thresholds.ts`, `components/editor/DoubtfulReads.tsx`, `ScriptKnowledgePanel.tsx`; `forgetReadingContext` wired in `lib/studio/api.ts:760` and `lib/os/actions.ts:58`.
- CONFIRMED-OPEN "breakdown's own memory across projects (`breakdown_memory()`) as a weaker thing prior": `breakdown_memory` exists only in `lib/breakdown/api.ts:84`, `core.ts`, and migration `20260927040000_breakdown_memory.sql`; `suite-priors.ts` does not reference it (it uses `writerMemory` confirmed/rejected names only).
- UNCLEAR/NOT CHECKED: confirmed story time for day rollovers (no story_day/rollover in suite-priors); remaining 95 inline patterns; profile facets; talking-prop merge (owner-measured, needs corpus); private real-script corpus (OWNER-ONLY); translation-workload report; `NAME:` language form.

## 3.22 (reader context)
- BUILT: `reading_corrections` list and `loadReadingContext` (`lib/studio/reading-cache`) present; cache forget wired (see 3.21).
- CONFIRMED-OPEN by claim, NOT CHECKED in code: other callers without context (pitch deck, brief, Spotify moods, version diff); FDX for non-screenplay formats (grep of `format-export.ts` shows no FDX, consistent with "not offered"); only latest locked revision as previous draft.

## 3.13 (iPhone app)
- BUILT confirmed: `public/manifest.webmanifest`, `public/sw.js`, `public/splash/` (only `splash-1125x2436.png` found: one size, not a set; UNCLEAR whether one size suffices), `components/mobile/InstallHint.tsx`, `lib/pwa/install.ts`; Web Push code `lib/push/dispatch.ts` (call_sheet payload test).
- CONFIRMED-OPEN: App Store wrapper: no `capacitor.config.*`, no `ios/` dir. Sign in with Apple: only `provider: 'discord'` found (`app/(suite)/auth/page.tsx:466`); no Apple provider.
- OWNER-ONLY/real device: "installs on an iPhone, opens without chrome, works offline on set, call sheet arrives as a notification"; Apple Developer account.

## 3.14 (admin and moderation)
- BUILT in tree: `lib/supabase/reports.ts` (including portfolio/media admin read at :121), migration `supabase/migrations/20261129000100_report_portfolio_media.sql`, tests `tests/integration/report-portfolio-media.test.ts`, `reports.test.ts`, `report-outcome-notify.test.ts`. Other admin screens and migrations (`20261115000700`, `20261121000600/700`, `20261116000400/500`) exist or are named; not individually opened.
- OWNER-ONLY: whether `20261129000100` has been applied to production/staging ("not yet run or applied" in the backlog; check via STATE/drift; STATE says production matches main only through 20261127000800, so likely still unapplied) and persona test "unrun".
- CONFIRMED-OPEN (per backlog, not contradicted): hide a reported piece/media item, show note words in queue, Report on mood boards/share links, guarding remaining tables, audit-log on label edit.

## 3.15 (email)
- CONFIRMED-OPEN: no sender in code. grep for resend|nodemailer|smtp in lib, app, package.json, scripts finds only `supabase/config.toml` commented `[auth.email.smtp]` and unrelated "resend" strings in `lib/studio/onset-offline*`. No email notification path honoring `notification_prefs`. OWNER-ONLY: the SMTP provider/domain (STATE 2c/2e says Resend, needs the domain first).

## 3.16 (launch practice)
- BUILT confirmed ("In place" list): `LICENSE`, `SECURITY.md`, `.github/CODEOWNERS`, `CHANGELOG.md` (+ release process), `adr/` (0001-0008 + README; backlog says "nine files": 8 ADRs + README = 9 files, OK), `release.yml`, `pr-title.yml`, `secret-scan.yml`, `sbom.yml`, `vitest.config.ts` coverage thresholds and `ci.yml:96-98` coverage step. Note: backlog says "the first four" ADRs but 0005-0008 exist; harmless.
- Possible STALE: `package.json` version is 1.0.0 and `git tag` printed nothing in this checkout (shallow clone may hide tags): the "first v* tag" owner item is UNCLEAR.
- OWNER-ONLY: signed commits, first tag, lawyer OK.

## 3.59 (Lounge phone list)
- OWNER-ONLY design call; code: `components/lounge/ChannelRail.tsx` holds channel rail plus PeopleFinder; I did not trace the phone stacking. UNCLEAR/CONFIRMED-OPEN by the item's own terms (needs owner to pick order).

## 3.62 (owner alerts reads)
- CONFIRMED-OPEN: `lib/supabase/today.ts:110-130` still pages ALL issued call sheets (`.not('issued_at','is',null)` with no date filter, via `allRows`), all shoot_days, all `budget_items` and `expenses` amounts per owned project (lines 129-130 select every row to sum client-side). No aggregate/RPC and no throttle seen in the grep.

## NOT CHECKED (explicit)
3.1 npm audit state; 3.39 H2 contrast and M8 TheCavern; 3.40 ruleset; 3.32 details beyond guides; 3.20 parser-gaps `it.fails`; 3.21 rollovers and pattern counts; 3.22 per-caller context; 3.14 per-migration contents; 3.18 (c) entity/mentions specs; 3.60 individual undo callers beyond file list; whether any listed migration is applied in production.
