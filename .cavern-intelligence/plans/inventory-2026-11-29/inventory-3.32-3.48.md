# INVENTORY: BACKLOG 3.32-3.48 and the plans (read-only; origin/main fetched, nothing edited in mc-e2efix)

## METHOD AND LIMITS (read first)
- Read origin/main only. Item text read in full for 3.32, 3.33, 3.34, 3.35, 3.36, 3.37, 3.38, 3.39, 3.40, 3.41, 3.42, 3.43, 3.44, 3.45, 3.47, 3.48.
- 3.46 is NOT in backlog-detail.md on origin/main (zero matches for "3.46"; the index line in BACKLOG.md points to it). Its text could not be read.
- Plans dated before 2026-11-01 (9 files): 10-10 film-graph-1, 10-11 editor-integration, 10-12 deep-brain, 10-17 admin-brief-questions, 10-17 dynamic-step-config, 10-25 lounge-overhaul, 10-27 ad-and-copy, 10-27 graph-cutover-audit, 10-27 guest-review-and-phases, 10-27 link-layer-and-card. Read by status-line survey (grep for headings, status, built, left, decided), not every line. Only the 10-10 plan has checkboxes (36 open, 0 ticked).
- Linked plans read the same way: 11-03 community-page, 11-07 information-architecture-and-sound, 11-07 phone-experience, 11-08 portfolio-upgrade, 11-08 records-linked-to-the-graph (full), 11-08 scenes-timeline, 11-08 soundtrack-home, 11-08 the-cavern-experience, 11-09 project-in-two-panes, 11-11 nightly-review; plus bible/audit-2026-11-07.md (High and Medium tables and action list only; Low and "good" sections not read) and adr/0008 (not read; only its pointer in 3.33).
- Code checks were greps and file listings on origin/main. No tests, builds or browser runs. Items marked UNVERIFIED were not settled by a code check.
- States: HALF-BUILT, NOT STARTED, OWNER-BLOCKED, DEVICE-ONLY as asked, plus UNVERIFIED for claims I could not settle.

## UNFINISHED ROWS
ID | item | state | exact missing piece | size | migration | main files | how confirmed
3.32-1 | Ad/copy: six phase IDs for Advertising and Copywriting | OWNER-BLOCKED | owner revisits the five-phase engine decision (plan decision 5) | M | n | plans/2026-10-27-ad-and-copy.md section 5 | doc only
3.33-1 | Co-writing: two-browser live check on the preview (beat pushed with editor closed, reopen keeps it, non-member refused on private channel, session note) | NOT STARTED | run and record it | S | n | e2e/editor-cowriting.spec.ts, e2e/editor-offline-merge.spec.ts | doc only
3.33-2 | editor-cowriting spec flakes about 1 in 6 under load | HALF-BUILT | stabilise the sync waits | S | n | e2e/editor-cowriting.spec.ts | doc only
3.33-3 | No probe of what each window and the DB hold when a dropped broadcast leaves them apart; no periodic repair | NOT STARTED | probe, then decide on repair | S-M | n | lib/scriptos/sync.ts, lib/scriptos/broadcast.ts | doc only (3.37 text)
3.34-1 | Run backlog-to-issues --create once | OWNER-BLOCKED | owner runs it | S | n | scripts/backlog-to-issues.mjs | file exists
3.34-2 | Enable Copilot coding agent and trial one S issue | OWNER-BLOCKED | owner | S | n | repo settings | doc only
3.34-3 | COPILOT_ASSIGN_PAT and AGENT_AUTOPILOT_ENABLED for daily dispatch (after 3.34-2) | OWNER-BLOCKED | owner | S | n | .github/workflows/agent-autopilot.yml | file exists
3.34-4 | Turn off Copilot auto-review; set PR_RISK_REQUEST_COPILOT; run nightly-review once by hand and read it | OWNER-BLOCKED | owner | S | n | .github/workflows/nightly-review.yml, scripts/nightly-review-prompt.md | files exist
3.34-5 | Run checks when a PR is ready, not on every push | NOT STARTED | ready_for_review trigger/job gating | S | n | .github/workflows/ci.yml | grep: no ready_for_review in ci.yml
3.34-6 | Tune the nightly rubric after a week of reviews | OWNER-BLOCKED | needs a week of output | S | n | scripts/nightly-review-prompt.md | doc only
3.35-1 | Toasts not in theme-scan | NOT STARTED | add triggers to STATES | S | n | scripts/theme-scan.mjs | doc only
3.35-2 | .stampSky film stamp still hard-codes #ff7a4d | NOT STARTED | theme token | S | n | components/film/film.module.css:46 | grep
3.35-3 | Other click-opened surfaces not in STATES | NOT STARTED | add each | S | n | scripts/theme-scan.mjs | doc only
3.36-1 | Phone pass by eye on Community | DEVICE-ONLY | owner's iPhone | S | n | components/community/* | doc only
3.36-2 | Calmer loading state on phone | NOT STARTED | design and build | S | n | components/community/* | doc only
3.36-3 | Home sharing TheCavern's data | UNVERIFIED | no TheCavern component outside tests found; home stats live in components/home/useHomeData.ts | S | n | components/home/useHomeData.ts | grep
3.36-4 | Does the Lounge keep its island entry | OWNER-BLOCKED | owner decision | S | n | island config | doc only
3.37-1 | Run a migrated spec against staging (needs staging service key and preview URL) | OWNER-BLOCKED | owner supplies secret and URL | S | n | e2e/support/stack.ts | doc only
3.37-2 | Nightly sweep deleting qa.*@journey.test accounts older than a day on staging | NOT STARTED | new script and schedule | S | n | scripts/ and .github/workflows/ (no such file) | file listing
3.37-3 | Specs still using hand-written sign-in or second-browser variants | UNVERIFIED | count not made | S | n | e2e/*.spec.ts | not counted
3.37-4 | Flake sweep: script-supervisor scene pick, editor-cowriting and offline-merge waits, accessibility contrast mid-animation, admin-support-analytics read after save | HALF-BUILT | sweep and fixes | S-M | n | e2e specs named | doc only
3.37-5 | Product question: keep a scene pick made while the supervisor view loads | OWNER-BLOCKED | owner answer | S | n | script-supervisor view | doc only
3.37-6 | Delete throwaway QA accounts in production | OWNER-BLOCKED | live data, owner step | S | n | Supabase Auth | doc only
3.38-1 | Redesign editor left bar | OWNER-BLOCKED | design call | M | n | components/editor | doc only
3.38-2 | Seed a day's cast calls from the schedule (not only the location and scene list) | NOT STARTED | S follow-up | S | n | components/studio/production/CallSheetsPanel.tsx | doc only
3.39-1 | H2: Misfit accent fails AA (candidate #ee3a0c); audit status never updated | UNVERIFIED | accent #d7340b not found in app/globals.css or lib/themes; Paper is default now (3.35) | S | n | app/globals.css, lib/themes | grep
3.39-2 | M8: TheCavern shows 0 creators on a failed stats call | UNVERIFIED | component not located | S | n | components/home/useHomeData.ts (returns stats) | grep
3.39-3 | M6: pdf-real-files reads no real PDFs | OWNER-BLOCKED | owner sends real script PDFs (3.20) | S | n | pdf reader tests | backlog text
3.39-4 | Audit bible file still shows old statuses after fixes | NOT STARTED | update the status column | S | n | .cavern-intelligence/bible/audit-2026-11-07.md | read
3.40-1 | Make claude-review a required check | OWNER-BLOCKED | needs a green run on a high-risk PR first; ruleset is outside code | S | n | .github/workflows/claude-review.yml | doc only
3.40-2 | Autonomous Claude reviewer that posts the marker | HALF-BUILT | status path exists (claude-review.yml and scripts/claude-review.mjs); autonomous posting needs worker token, untested | S-M | n | .github/workflows/claude-review.yml | file listing
3.40-3 | Per-file git spawns in the gate | NOT STARTED | optimise | S | n | gate script | doc only
3.40-4 | PR-level browser job when UI paths change | UNVERIFIED | ci.yml has a changes job; not confirmed to run browser specs | S | n | .github/workflows/ci.yml | grep
3.41-1 | Real iPhone pass of every slice | DEVICE-ONLY | owner's iPhone | S | n | phone surfaces | doc only
3.41-2 | Editor on phone: Board and Outline views, Find/Replace as sheet, table-read controls, hardware-keyboard check | NOT STARTED | build | M | n | components/editor | plan line 20; 3.56
3.41-3 | Studio tabs as sheet or segmented bar; stripboard as horizontal-only landscape view | NOT STARTED | build | M | n | components/studio | 3.56 (grep found no landscape stripboard view)
3.41-4 | Keyboard hides the focused field in landscape (Studio, Profile, Settings, Jobs) | HALF-BUILT | pill step-aside done 11-15; these cases not re-audited | S | n | components/mobile/* | plan and 3.41
3.41-5 | Browser spec per surface at 393x852 and 852x393 | HALF-BUILT | phone specs exist for editor, keyboard, sheet, dialogs, On set, Community, Sound; not all surfaces | S-M each | n | e2e/phone-*.spec.ts, e2e/*-phone.spec.ts | file listing
3.41-6 | mobile-audit.yml not yet required | OWNER-BLOCKED | owner decides | S | n | .github/workflows/mobile-audit.yml | doc only
3.42-1 | Real-phone pass of Sound, both orientations; Spotify control needs Premium | DEVICE-ONLY | owner's device and account | S | n | components/sound/*, lib/spotify/playback.ts | doc only
3.42-2 | Desktop browser spec for Sound rooms and timeline | NOT STARTED | write spec | S-M | n | e2e (only sound-phone.spec.ts and smoke lists) | file listing
3.42-3 | By-eye look at the minimap | OWNER-BLOCKED | owner visual check | S | n | timeline components | doc only
3.42-4 | suggestForScene rule: action lines only, or minimum over every line | OWNER-BLOCKED | owner decision | S | n | suggestForScene | doc only
3.42-5 | Strips for other writing surfaces (step 6) | OWNER-BLOCKED | owner call (plain text boxes may need none) | S | n | tool strip components | doc only
3.42-6 | Owner has used the Sound desk | DEVICE-ONLY | owner use | S | n | n/a | done-when text
3.43-1 | Carved scene headings in the rock | NOT STARTED | build | M | n | lib/cavern/journey.ts, lib/cavern/cave.ts | grep "carv": no code
3.43-2 | Characters as fireflies | NOT STARTED | build (lib/cavern/spores.ts exists, not confirmed as this) | M | n | lib/cavern/ | grep "firefl": none
3.43-3 | Tracks tagged to a scene colour that scene's section | NOT STARTED | colour is mood and cover only | S-M | n | lib/cavern/journey.ts, lib/cavern/useJourney.ts | read lines 124-128
3.43-4 | Pace follows the tempo | NOT STARTED | build | M | n | lib/cavern/runner.ts | doc only
3.43-5 | Script chooser (journey takes scripts[0]) | NOT STARTED | picker UI and state | S-M | n | lib/cavern/useJourney.ts:23 | read
3.43-6 | Remembered settings on device | NOT STARTED | device preference (localStorage allowed) | S | n | lib/cavern/CavernContext.tsx | grep: no localStorage there
3.43-7 | Browser spec for /cavern | NOT STARTED | write spec | S | n | e2e | no cavern spec listed
3.43-8 | Traveller run cycle still stick-figure limbs | HALF-BUILT | draw cycle | S | n | lib/cavern/runner.ts, components/shell/CavernVisualizer.tsx | doc only
3.43-9 | Corner window look at size; page around cave not redesigned | HALF-BUILT | look and redesign | S | n | components/shell/CavernHost.tsx | doc only
3.43-10 | Real-device touch and native fullscreen; owner flies it; sound by ear | DEVICE-ONLY | owner and device | S | n | n/a | doc only
3.44-1 | Cover image as upload (now a typed https link) | NOT STARTED | storage bucket and policies | M | y | app/(suite)/portfolio/manage/page.tsx | grep: no storage upload in portfolio pages
3.44-2 | View counts per piece | NOT STARTED | counting and display | S-M | y | portfolio tables and pages | grep view_count: none
3.44-3 | Verified-credit label ("confirmed by the producer") | UNVERIFIED | 3.56 says not built; credit requests built 11-21 | S | n | app/(suite)/portfolio/page.tsx | not settled
3.44-4 | Festivals pulled from Distribution | UNVERIFIED | 3.56 says not built; page reads festival_submissions (portfolio/page.tsx:284) | S | n | portfolio/page.tsx | grep
3.45-1 | Scan a printed QR with a phone | DEVICE-ONLY | owner's phone | S | n | portfolio one-sheet QR | backlog text
3.45-2 | Crew call page prints itself (app/(suite)/call/[id]) | OWNER-BLOCKED | left alone by decision; owner to choose | S | n | app/(suite)/call/[id] | backlog text
3.45-3 | Footer and page numbers via CSS margin boxes (Chromium only) | HALF-BUILT | fallback for Safari and Firefox | S | n | lib/print/print.ts | doc only
3.45-4 | Unseen printed pages: pitch (needs real images), revisions, three records sheets, page 2+ | NOT STARTED | look at printed output | S | n | lib/studio/print-samples test | backlog text
3.45-5 | Logo as upload (now a typed https link) | NOT STARTED | storage bucket and policies | M | y | projects.logo_url (20261116000000) | doc and grep
3.45-6 | Logo on PDF one-sheet | NOT STARTED | add logo to layout | S | n | lib/portfolio/one-sheet.ts | grep: no logo
3.45-7 | Logo on crew call page | NOT STARTED | add logo | S | n | app/(suite)/call/[id] | doc only
3.46-1 | Item text missing from backlog-detail.md (index only) | UNVERIFIED | write the detail; remaining scope unknown | S | n | .cavern-intelligence/backlog-detail.md | git grep "3.46" empty
3.47-1 | Phone spec for stacked panes (phone keeps one pane and a switcher) | NOT STARTED | write spec, both orientations | S | n | e2e/split.spec.ts | grep: no phone size
3.47-2 | Owner uses the pair and the headers (done-when) | OWNER-BLOCKED | owner use | S | n | n/a | done-when text
3.48-1 | Measure blur cost on a real iPhone; decide stripboard strips | DEVICE-ONLY | device | S | n | lib/ and stripboard styles | backlog text
3.48-2 | .continueFloat frost not visually checked | HALF-BUILT | visual check | S | n | components/mobile/mobile.module.css:99 | read
3.48-3 | Owner uses frosted mode (done-when) | OWNER-BLOCKED | owner use | S | n | n/a | done-when text
P-10-11-1 | E1: take editor page apart (no useScriptDocument, useScriptSelection, useEditorPanels, useFilm) | NOT STARTED | split page | L | n | app/(suite)/editor/page.tsx | 3.56 (not re-measured)
P-10-11-2 | E0 rename-ripple spec is fixme | HALF-BUILT | make it pass | S-M | n | e2e rename spec | 3.56
P-10-11-3 | E4 offline queue for editor row writes | NOT STARTED | build | M | n | lib/film/ | 3.18 text
P-10-11-4 | Gutter default: owner to confirm (plan decision 4) | OWNER-BLOCKED | owner confirm | S | n | editor gutter | plan section 6b
P-10-12-1 | B4 document profile: headings, transitions, cue style | HALF-BUILT | first piece only (11-01) | M | n | lib/scriptos/ | plan section 6
P-10-12-2 | B8 memory: line overrides and per-writer memory | HALF-BUILT | first slice only | M | n | lib/scriptos/ | plan section 6
P-10-12-3 | B5 worker or main thread for decoder | OWNER-BLOCKED | decide from measured cost | S | n | lib/scriptos/ | plan section 8
P-10-12-4 | E0 render-cost baseline | NOT STARTED | measure first | S | n | editor | plan section 7
P-10-12-5 | B2 example suite and round-trip property test | NOT STARTED | write | S | n | lib/scriptos/ | plan section 6
P-10-12-6 | Action after speech with no blank lines (F1 about 0.6) | NOT STARTED | known gap, no fix | M | n | lib/scriptos/ | plan section 5
P-10-17-admin | Brief-questions admin "Not built" section | UNVERIFIED | section not read | S | n | /admin/brief-questions | plan line 71
P-10-17-steps | Dynamic step config (steps as JSON) | OWNER-BLOCKED | three owner decisions in section 7 before slice 1 | M-L | n | lib/guides/workflows.ts (planned content/workflows/*.json) | plan status line: nothing built
P-10-25-L5 | Lounge redesign (rail, phone, empty states, onboarding) | UNVERIFIED | L5 not ticked; not checked in code | M | n | app/(suite)/lounge | plan table
P-10-27-cutover-a | Shoot days by shoot_day_id in readers | OWNER-BLOCKED | owner call (renumbering); first slice 11-02 | L | y | lib/film/days.ts and integer readers | plan and 3.18
P-10-27-cutover-b | scenes.location text still written and read as fallback | OWNER-BLOCKED | owner call; text kept by design | M | y | scene-sync | 3.18 and 3.56
P-10-27-guest-a | D2: approved lifecycle and audience on media; media versions | NOT STARTED | build | L | y | lib/film/, supabase/migrations | 3.56
P-10-27-guest-b | phase_gates written, no UI reads it (3.18 says a gate on PhasePanel; not found) | HALF-BUILT | build the read UI or correct 3.18 | M | n | lib/supabase/database.types.ts only | grep: phase_gates in types only
P-10-27-guest-c | Gate items beyond library (scripts, documents) | NOT STARTED | build | M | n | phase gate code | 3.18 text
P-10-27-link-a | Who approves and passes a phase gate | OWNER-BLOCKED | owner answer | S | n | plan section | plan line 223
P-10-27-link-b | ENTITY_KINDS omits three kinds the DB allows | UNVERIFIED | not grepped | S | n | lib/film/links.ts | 3.56 text

## COUNTS (92 rows)
- OWNER-BLOCKED: 26
- NOT STARTED: 35
- HALF-BUILT: 13
- DEVICE-ONLY: 7
- UNVERIFIED (not settled by code check): 11

## STALE TEXT (built or contradicted; not counted above)
- 3.33: "conflict prompt gone" is true: no "conflict" in components/editor, app/(suite)/editor or lib/scriptos sync.
- 3.39 H1, H4, M1: fixed by useSettingsList (CameraReportView imports it); 3.38 says built.
- 3.38: the owner-only write problem is built via production_records per its text.
- 3.42 and 3.56: 3.56 says the editor does not read ?scene=; app/(suite)/editor/page.tsx:796 reads it. 3.56 also says there is no "Read from here"; a "from this scene" control and its test exist (SoundPanel).
- 3.56: "search hits do not open cards" conflicts with 3.18 (built 11-17); not code-checked.
- 3.35: premise (Misfit default) is stale in its own text.
- 3.36: "signed-in / to Community" was decided 11-17, not open.
- 3.45: window.open remaining (PaperworkView.tsx:203) is a document download, not a print pop-up.
- 3.10-plan 10-10 film-graph-1: 36 unticked checkboxes for a step 3.18 says is built.
- 10-25 lounge L6 (guide channels to Learn): no type 'guide' channel code found; likely built, not confirmed.
- 3.44: "festivals pulled from Distribution" likely built (see 3.44-4).
- Stray: I created and deleted one empty scratch file by mistake during the run. Nothing in the repo changed.

## NOT READ (explicit)
- 3.46 text (absent).
- Full text of plans 10-17 admin-brief-questions (section "Not built"), 10-25 lounge-overhaul (L1, L5 detail), 10-27 guest-review and link-layer (only status and survey lines), 10-11 editor-integration and 10-12 deep-brain (survey lines, not every paragraph), 11-03, 11-07 (both), 11-08 portfolio, scenes-timeline, soundtrack-home, the-cavern-experience (survey lines), 11-09 and 11-11 (partial).
- bible/audit-2026-11-07.md Low findings and "good" section; adr/0008 body.
- Out of scope by date and link: 2026-11-02 island plan and all other 11-13 to 11-22 plans not linked from 3.32-3.48.
- Not run: tests, typecheck, builds, browsers. Migrations not read for content, only existence.
