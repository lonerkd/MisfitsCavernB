# Inventory: backlog-detail 3.49–3.56 and plans dated 2026-11-* (origin/main, read-only)

Columns: ID | item | state | exact missing piece | size | mig (y/n) | main files | how confirmed
States: NOT STARTED, HALF-BUILT, OWNER-BLOCKED, DEVICE-ONLY. "(unverified)" = doc says open, grep inconclusive.

## Section A: backlog-detail 3.49 (Reveal Gate)

| ID | Item | State | Exact missing piece | Size | Mig | Main files | Confirmed |
|---|---|---|---|---|---|---|---|
| A1 | Audiences in the reveal; 3–5 testers; date or trigger | OWNER-BLOCKED | Owner decisions (plan "Decisions still the owner's") | - | n | plans/2026-11-13-reveal-gate.md | doc only |
| A2 | Gate line 1: e2e-local nightly green 7 days running, main CI green | NOT STARTED | Time-gated, not code; check nightly history before ticking | - | n | .github/workflows/e2e-scheduled.yml | doc only |
| A3 | Gate line 2: custom SMTP; sign-up, confirm, reset on production | OWNER-BLOCKED | SMTP provider and domain (BACKLOG 1, 3.15) | - | n | Supabase Auth dashboard | doc only |
| A4 | Gate line 3: leaked-password protection; no open P0/P1; advisors reviewed | OWNER-BLOCKED | Dashboard toggle; advisor review not done | S | n | Supabase Auth | doc only (STATE known issues) |
| A5 | Gate line 4: Vercel current with main; Supabase usage inside plan | OWNER-BLOCKED | Usage decisions (BACKLOG 1) | - | n | Vercel, Supabase dashboards | doc only |
| A6 | Gate line 5: one real iPhone pass; install to Home Screen | DEVICE-ONLY | Real iPhone | - | n | - | doc only |
| A7 | Gate line 6: stats ticker floor; 3.46 findings; QA accounts deleted | NOT STARTED | Ticker floor not checked; QA deletion is owner's | S | n | stats ticker (not located) | doc only |
| A8 | Gate line 7: lawyer review of /privacy and /terms | OWNER-BLOCKED | Lawyer | - | n | lib/legal/legal.ts | doc only |
| A9 | Gate line 8: first creative drop | OWNER-BLOCKED | Owner's creative work | - | n | - | doc only |
| A10 | Each gate line made measurable (script prints gate status) | NOT STARTED | Script not built | S | n | scripts/ | doc only |
| A11 | Ad writers: branded PDF, past-version export, non-Latin PDF font | NOT STARTED | Three items | S–M | n | lib/print, lib/studio | doc only |
| A12 | Podcast / documentary: no audio-first tools | NOT STARTED | Audio-first tools | L | y? | components/studio | doc only |
| A13 | Blog writers: no export to a blog platform | NOT STARTED | Platform export | M | n | lib/scriptos/format-export.ts | doc only |
| A14 | Spotify real Premium pass | DEVICE-ONLY | Premium account | - | n | - | doc only |
| A15 | Discord integration (4.2) "blocked" | OWNER-BLOCKED | Owner's Discord decision | - | n | - | doc only |
| A16 | Pinterest / Drive-style docs and sheets: not scoped | OWNER-BLOCKED | Scope decision | - | n | - | doc only |

## Section B: backlog-detail 3.50 (Role model)

| ID | Item | State | Exact missing piece | Size | Mig | Main files | Confirmed |
|---|---|---|---|---|---|---|---|
| B1 | `can_shape_project` not delegated to `internal.has_capability` | OWNER-BLOCKED | Owner go first; latest definition (20261015040416) has no has_capability | M | y | supabase/migrations/20261015040416_crew_permissions_fix.sql; 20261113000200_capabilities.sql | code checked |
| B2 | Pending member's crew card shows the template as if confirmed | NOT STARTED | UI change | S | n | components/studio/production/CrewView.tsx | doc only |
| B3 | Refused-save messages name the permission | NOT STARTED | Toast copy on refused saves | S | n | components/studio | doc only |
| B4 | Role-shaped Today: my scenes, what I owe per role | NOT STARTED | Fuller role-shaped Today (Your day exists) | S–M | n | components/community/YourDay.tsx | doc only |
| B5 | Two-browser spec per role family | NOT STARTED | Per-family specs | M | n | e2e/ | not confirmed (generic only) |
| B6 | Practitioner run per Tier 1 role (also 3.51 item 5) | OWNER-BLOCKED | Needs real practitioners | - | n | - | doc only |
| B7 | Owner's first message was cut off: confirm intent | OWNER-BLOCKED | Owner | - | n | - | doc only |
| B8 | Role holding more than one tier (default: highest wins) | OWNER-BLOCKED | Owner decision | - | n | - | doc only |

## Section C: backlog-detail 3.51 (Role suites) and the role-suites audit

| ID | Item | State | Exact missing piece | Size | Mig | Main files | Confirmed |
|---|---|---|---|---|---|---|---|
| C1 | Performer self-tape tool | NOT STARTED | Tool; CastingBoard only has copy | M | y? | components/studio/CastingBoard.tsx | code checked |
| C2 | Performer: anything after the shoot day (R19) | NOT STARTED | Post-shoot performer surface | M | y? | - | doc only |
| C3 | Outside: approval tied to a picture cut (media versions) | NOT STARTED | Media versions; no hit in code | M | y | components/studio/tabs/ReviewPanel.tsx | code checked |
| C4 | Outside: investor deck or budget summary | NOT STARTED | Investor summary (PitchDeck not confirmed as one) | M | n | components/studio/PitchDeck.tsx | partly checked |
| C5 | Outside: screening link for a distributor | NOT STARTED | Screening link; no hit | M | y | - | code checked |
| C6 | Outside: press kit inside the review link | NOT STARTED | Press kit in link | S–M | n | - | doc only |
| C7 | Owner's picker on a phone (review) | NOT STARTED | Phone picker | S | n | - | doc only |
| C8 | Guide workflow for the video, article and game formats | NOT STARTED | Guide workflows | S–M each | n | lib/guides/steps.ts | doc only |
| C9 | Carry an ad or article into a production plan | NOT STARTED | Handoff | S–M | n | - | doc only |
| C10 | Publishing step to a channel or CMS (R3, R5) | NOT STARTED | Publishing | M | y? | - | doc only |
| C11 | Script revision raising "Changes the plan" automatically | NOT STARTED | Automatic trigger | S–M | n | components/studio/production/ChangeImpactPanel.tsx | doc only |
| C12 | Package for editor as a numbered version the editor acknowledges | NOT STARTED | Version and acknowledgement | S–M | y | Editorial handoff in components/studio | doc only |
| C13 | Selected takes arrive in the editor's timeline or post cut | NOT STARTED | Timeline landing | S–M | n | - | doc only |
| C14 | Script supervisor: paper-style page breaks in lined script | NOT STARTED | Page breaks | S–M | n | - | doc only |
| C15 | Director: live on-the-day view apart from On set | NOT STARTED | Separate live view | S | n | - | doc only |
| C16 | Owner who directs sees the director's day card | NOT STARTED | Card when profile craft is not Direction | S | n | components/community/YourDay.tsx | doc only |
| C17 | Surfaces outside Production tab not audited against roles | NOT STARTED | Audit: editor, Library, Sound, Pitch, Share | M | n | - | doc only |
| C18 | Sound: spotting / effects list tied to scenes (R17) | NOT STARTED | Spotting list | M | y | - | doc only |
| C19 | Music: cue sheet and licensing tracker (R17) | NOT STARTED | Cue sheet | M | y | - | doc only |
| C20 | Art: references as tracked assets; no Pinterest import (R14) | NOT STARTED | Tracked assets | L | y | - | doc only |
| C21 | Production: invoices, cash flow, Excel / Movie Magic export (4.6) | HALF-BUILT | Excel budget export and cash flow exist; invoices missing | M | n | lib/studio/budget-sheet.ts | code checked |
| C22 | Location packet as one shareable page (R16) | NOT STARTED | Shareable page | S–M | n | - | doc only |
| C23 | Casting intake, Backstage-style (R15) | OWNER-BLOCKED | Launch role or integration decision | M | n | - | doc only |
| C24 | Camera: overhead / blocking diagram (R13) | NOT STARTED | Diagram | M | n | - | doc only |
| C25 | Editorial: review comments pinned to a picture version (R18) | NOT STARTED | Version pinning | M | y | - | doc only |
| C26 | Director: scene identity across a script change (R10) | HALF-BUILT | Film graph (see D-rows / 3.18) | L | y | supabase | doc only |

## Section D: backlog-detail 3.52 (Phase requirements)

| ID | Item | State | Exact missing piece | Size | Mig | Main files | Confirmed |
|---|---|---|---|---|---|---|---|
| D1 | Finishing path (a): hand-typed and path sets both counted | NOT STARTED | Count only keyed rows, or convert or remove lookalikes | S–M | y | lib/os/finish.ts; supabase/migrations/20261127000700_finishing_path.sql | code checked (file present) |
| D2 | Finishing (b): `after` rule checks done, not proof | NOT STARTED | Check proof holds | S | y | 20261127000700_finishing_path.sql | code checked |
| D3 | Finishing (c): any project member can remove a path step | OWNER-BLOCKED | Decide whether `can_shape_project` is needed; policy change | S | y | post_items policy | doc only |
| D4 | Finishing (d): concurrent set-up hits 23505 | NOT STARTED | Handle 23505 as "already set up" | S | n | lib/os/finish.ts | doc only |
| D5 | Demo worlds: post items typed by hand | NOT STARTED | Seed keyed paths | S | n | scripts/demo | doc only |
| D6 | Picture master file not checked for video or spec | NOT STARTED | File-type check | S | n | lib/os/finish.ts | doc only |
| D7 | Colour and titles have no tool of their own | NOT STARTED | Proof via locked cut, notes, file (limit) | M | n | - | doc only |
| D8 | Several library files: only the first attaches | NOT STARTED | Attach all | S | n | - | doc only |
| D9 | Ad / Copywriting deliverables are a separate system | NOT STARTED | Unify with path | M | y? | - | doc only |
| D10 | Crew confirmed per role: roles-required list per format | OWNER-BLOCKED | Product call | M | y | - | doc only |
| D11 | Readiness tick is "has any record", not "complete" | NOT STARTED | Per-record status | M | y | lib/roles/readiness.ts | doc only |

## Section E: backlog-detail 3.53 (Notifications) and the notification plan, plus the 3.55 review

| ID | Item | State | Exact missing piece | Size | Mig | Main files | Confirmed |
|---|---|---|---|---|---|---|---|
| E1 | Slice 3 checks: call sheet changed; notes open before lock; budget moved since approved; milestone one step away | NOT STARTED | Only shoot-soon exists | M | y | supabase/migrations/20261123000300_notice_shoot_soon_permit.sql (shoot-soon only) | code checked |
| E2 | Slice 4: timing from behaviour, min gap, daily cap, urgent exempt | NOT STARTED | Timing logic | M | y | lib/push/dispatch.ts | code checked (no cap or gap) |
| E3 | Slice 5: "Why this?" line on each notification | NOT STARTED | UI line | S | n | components/notifications | code checked (no hit) |
| E4 | Slice 5: per-kind switches for the new kinds | NOT STARTED | Switches | S | n | lib/notifications/prefs.ts | doc only |
| E5 | Slice 5: digest option | NOT STARTED | Digest; only "held-digest" tag exists | M | y | lib/push | code checked |
| E6 | Slice 6: email digest | OWNER-BLOCKED | Domain and Resend | M | n | - | doc only |
| E7 | Owner: digest default; mute per project | OWNER-BLOCKED | Owner decision | - | n | - | doc only |
| E8 | Held-push worker runs about 96 times a night | NOT STARTED | `release_after` column, select only due rows | M | y | lib/push/dispatch.ts; 20261123000100_push_release_held.sql | code checked (no release_after) |
| E9 | Shoot-soon notice skips second shoot day, same date and location | NOT STARTED | Add day_number to `distinct on` | S | y | 20261123000300_notice_shoot_soon_permit.sql line 34 | code checked |
| E10 | Permanent save error closes co-writing send gate silently | NOT STARTED | Toast and retry timer | S | n | lib/scriptos/sync.ts ~196–203 | doc only |
| E11 | Reconcile never advances baseContent | NOT STARTED | Assign merged text as next base | S | n | lib/scriptos/sync.ts (assignments only at lines 70, 230) | code checked |
| E12 | Character warning dismissals silent on failure, localStorage only | NOT STARTED | Toast; device vs table decision | S | n | components/studio/CharacterWarnings.tsx; lib/scriptos/warning-dismissals.ts | code checked (localStorage) |
| E13 | Tool kept beside each project is localStorage only (RULES 3) | OWNER-BLOCKED | Device-level or table decision | S | n | lib/split/pair.ts | code checked |
| E14 | Film grain writes swallow localStorage errors | NOT STARTED | Toast or accept device-level | S | n | lib/ui/grain.ts lines 59, 67 | code checked |
| E15 | Back link: Cmd/Ctrl-click closes a layer | NOT STARTED (unverified) | Taskbar line 719 checks modifiers; pill's MobileTabBar not checked | S | n | components/shell/EcosystemTaskbar.tsx; MobileTabBar.tsx | partly checked |
| E16 | Budget "Approved by <name>" never shows name | NOT STARTED | `budget_approved_by` not selected in any component | S | n | components/studio/production/BudgetApproval.tsx, MoneyView.tsx | code checked |
| E17 | BreakdownView turns failed budget read into "Set a budget" | NOT STARTED (unverified) | Show error and retry | S | n | components/studio/production/BreakdownView.tsx | doc only |
| E18 | ScheduleVersions failed load reads "No versions yet" | HALF-BUILT | Toast added (line 41); hint still says "No versions yet" (line 133) | S | n | components/studio/production/ScheduleVersions.tsx | code checked |
| E19 | array-diff copies whole frontier per step (about 50 MB) | NOT STARTED | Store window or lower MAX_EDITS | S–M | n | lib/scriptos/array-diff.ts line 19 | code checked |
| E20 | proseArticleDoc drops a later paragraph repeating the lead | NOT STARTED (unverified) | Remove only the lead's own block | S | n | lib/scriptos/format-export.ts:199 | doc only |
| E21 | Scene gutter cost line overflows 48 px at $1M+ | NOT STARTED (unverified) | Abbreviate and test | S | n | components/editor/SceneGutter.tsx; lib/film/gutter.ts | doc only |
| E22 | Browser look: Capture button; Rainbow theme cost and contrast | DEVICE-ONLY | Visual check on device | - | n | - | doc only |
| E23 | CourtListener token in .perch/mcp.json in public git history | OWNER-BLOCKED | Confirm rotation reported (RULES 6: no history rewrite) | - | n | .perch/mcp.json | doc only |

## Section F: backlog-detail 3.54 (Play) and the competitor-parity and play plans

| ID | Item | State | Exact missing piece | Size | Mig | Main files | Confirmed |
|---|---|---|---|---|---|---|---|
| F1 | Notes project: free-form boards inside it | NOT STARTED | Boards in Notes project | M | n | - | doc only |
| F2 | Notes project: island and hub phase entries not audited | NOT STARTED | Audit | S | n | lib/island | doc only |
| F3 | "New notes project" shortcut on Community | NOT STARTED | Shortcut | S | n | components/community | doc only |
| F4 | Notes project by-eye pass | DEVICE-ONLY | Visual pass | - | n | - | doc only |
| F5 | Slice 2 canvas: free surface, any item placed and linked | NOT STARTED | Canvas (Cavern and Mark3D only match "canvas") | L | y | - | code checked |
| F6 | Slice 3 tangents: branch from here, merge back | NOT STARTED | Branching (no hit) | M | y | - | code checked |
| F7 | Slice 4 contextual search with project context | NOT STARTED | Contextual search | M–L | n | - | doc only |
| F8 | Slice 5 the map: phases as a map | NOT STARTED | Map | M | n | - | doc only |
| F9 | Slice 6 practitioner run vs FilmUsage and StudioBinder | OWNER-BLOCKED | Real producer or first AD | - | n | - | doc only |
| F10 | Movie Magic interchange: breakdown tags in FDX (.sex TagData) | NOT STARTED | Tags in export | M | n | lib/scriptos/fdx-export.ts (no TagData) | code checked |
| F11 | FDX page number in SceneProperties | NOT STARTED | Page number | S | n | lib/scriptos/fdx-export.ts | doc only |
| F12 | Check the export in real Movie Magic and Final Draft | DEVICE-ONLY | Real software | - | n | - | doc only |
| F13 | Hospital lookup automatically | OWNER-BLOCKED | Places service (costs) | M | n | - | doc only |
| F14 | Send call sheet by SMS from server | OWNER-BLOCKED | SMS provider (cost); no provider found in lib or app | M | n | lib/studio/call-sms.ts (link only) | code checked |
| F15 | Per-recipient personalisation of the call sheet | NOT STARTED (unverified) | Personalise | S | n | - | doc only |
| F16 | Preset union tables and rate cards | OWNER-BLOCKED | Producer input on defaults | M | y | lib/studio/fringes.ts (fringes and per diems only) | code checked |
| F17 | Money slice 2: rates × days, currency, tax | NOT STARTED | Slice 2 | M | y? | - | doc only |
| F18 | Money slice 4: cash-flow export checks | NOT STARTED | Checks | S | n | - | doc only |
| F19 | Assisted breakdown pass (a model) | OWNER-BLOCKED | Product and cost call | M | n | - | doc only |
| F20 | Storyboard annotation: arrows, tags on frames | NOT STARTED (unverified) | Arrows and tagger | S–M | n | components/studio (shot designer) | doc only |
| F21 | Owner: Movie Magic interchange before budget depth? | OWNER-BLOCKED | Owner order decision | - | n | - | doc only |
| F22 | Play plan: which slice first; free project vs formats; canvas vs mood boards; tangents across projects | OWNER-BLOCKED | Owner decisions | - | n | - | doc only |

## Section G: backlog-detail 3.55 review

No separate rows. Each 3.55 finding is covered in Section E (E8–E23). 3.55 items fixed on main are in the stale list.

## Section H: backlog-detail 3.56 (Plan-versus-code audit)

| ID | Item | State | Exact missing piece | Size | Mig | Main files | Confirmed |
|---|---|---|---|---|---|---|---|
| G1 | Graph cutover: shoot-day integer keys; no ShootDay object | OWNER-BLOCKED | Renumbering decision, then migration | L | y | lib/studio/api.ts (updateScene uses shoot_day) | code checked |
| G2 | `scenes.location` text still written and read by fallback | OWNER-BLOCKED | Keep as input, or owner call | M | y | scene-sync | doc only |
| G3 | `character_name` keys call-sheet and readiness views | NOT STARTED | Move to `character_id` | M | y | - | doc only |
| G4 | Guest review: no versions for media or documents | NOT STARTED | Versions | L | y | - | doc only |
| G5 | Guest review: no approved lifecycle or audience on media (D2) | NOT STARTED | Lifecycle | M | y | - | doc only |
| G6 | `phase_gates` written but no UI reads it | NOT STARTED | UI | S–M | n | supabase/migrations/20261031000000_phase_gates.sql | code checked (no UI) |
| G7 | Editor: 1,314 lines without the planned hooks | NOT STARTED | useScriptDocument, useScriptSelection, useFilm absent; useEditorPanels not checked | L | n | app/(suite)/editor/page.tsx (1314 lines) | code checked |
| G10 | Dynamic step config (plan 5): JSON step files, `autoWhen` | OWNER-BLOCKED | Three owner decisions first | L | y? | plans/2026-10-17-dynamic-step-config.md | doc only |
| G11 | Phone: no landscape stripboard view | NOT STARTED | Landscape view | M | n | components/studio/production | code checked |
| G12 | Phone: no Studio tab sheet | NOT STARTED (unverified) | Tab sheet | S–M | n | components/studio | doc only |
| G13 | Phone: per-surface specs at 393×852 and 852×393 | HALF-BUILT | Several specs exist (sound-phone, community-phone, phone-editor, phone-keyboard, breakdown-categories-phone); not per surface | M | n | e2e/ | code checked |
| G14 | Phone: real iPhone pass | DEVICE-ONLY | Real iPhone | - | n | - | doc only |
| G15 | Sound: no editor-to-scene deep link (`?scene=`) | NOT STARTED | Read `scene` param; soundtrack page reads only `tab` | S | n | app/(suite)/soundtrack/page.tsx | code checked |
| G16 | Sound: no "Read from here" | NOT STARTED | Table read from scene | S–M | n | - | code checked (no hit) |
| G17 | Sound: no desktop browser spec for rooms or timeline | NOT STARTED (unverified) | Desktop spec | S | n | e2e/ | partly checked |
| G29 | Link layer: search hits do not open cards | NOT STARTED (unverified) | Open cards from search | S–M | n | lib/film/links.ts | doc only |
| G30 | Link layer: ENTITY_KINDS omits three kinds the database allows | NOT STARTED | Add the three kinds | S | n | lib/film/links.ts | code checked (constant present; diff vs DB not done) |
| G31 | Portfolio: cover upload (cover_url is a link) | NOT STARTED | Upload to storage | M | n | app/(public)/p/[token]/page.tsx; components/portfolio | code checked |
| G32 | Portfolio: view counts | NOT STARTED | Owner-only counts | M | y | - | doc only |
| G33 | Portfolio: festivals pulled from Distribution (person page) | NOT STARTED | Festivals | M | n | - | doc only |
| G34 | Portfolio: verified-credit label | HALF-BUILT | Confirmed credits shown; label not checked | S | n | app/(public)/u/[handle]/page.tsx | doc only |
| G35 | Portfolio: share image on /u/<handle> | NOT STARTED | openGraph images | S | n | app/(public)/u/[handle]/page.tsx | code checked (none) |
| G36 | Owner: drop `internal.cast_list_backup` about 2026-12-17 | OWNER-BLOCKED | Destructive, dated; RULES 7 | S | y | supabase/migrations/20261117200000_drop_scenes_cast_list.sql | code checked |
| G37 | Owner: reveal gate lines; places, SMS and Resend services | OWNER-BLOCKED | Owner services | - | n | - | doc only |
| G38 | Nightly review: owner steps (Copilot off; run once) | OWNER-BLOCKED | Owner | - | n | .github/workflows/nightly-review.yml | code checked (workflow exists) |

## Section I: 3.43 Cavern (plans/2026-11-08-the-cavern-experience.md)

| ID | Item | State | Exact missing piece | Size | Mig | Main files | Confirmed |
|---|---|---|---|---|---|---|---|
| G18 | Scene headings carved in the rock | NOT STARTED | Carving | M | n | components/shell/cavernScene.ts | code checked (no hit) |
| G19 | Characters as fireflies | NOT STARTED | Fireflies | M | n | components/shell/cavernScene.ts | code checked (no hit) |
| G20 | Tracks tagged to a scene colour that scene's section | NOT STARTED | Colour by tag | S | n | lib/cavern/journey.ts | doc only |
| G21 | Script chooser (takes first script) | NOT STARTED | Chooser | S | n | lib/cavern/useJourney.ts | doc only |
| G22 | Remembered settings on /cavern | NOT STARTED | Remember | S | n | app/(suite)/cavern/page.tsx | doc only |
| G23 | Figure's pace follows the tempo | NOT STARTED | Tempo | S–M | n | lib/cavern/runner.ts | doc only |
| G24 | Browser spec for /cavern | NOT STARTED | Spec | S | n | e2e/ | doc only |
| G25 | Owner flies it; real device; whether Spotify share carries audio | DEVICE-ONLY | Device and owner | - | n | - | doc only |
| P4 | Tally "N m in" (owner: Claude decides) | NOT STARTED (unverified) | Tally | S | n | components/shell/CavernVisualizer.tsx | doc only |
| P5 | Reduced motion: no pulses or flashes in the cave | NOT STARTED (unverified) | Check and fix | S | n | components/shell/cavernScene.ts | doc only |

## Section J: 2026-11-02 island plan

| ID | Item | State | Exact missing piece | Size | Mig | Main files | Confirmed |
|---|---|---|---|---|---|---|---|
| I1 | One island core: pill folded in (activities, on-set, search) | NOT STARTED | Fold pill into core | M | n | lib/island; components/mobile/MobileTabBar.tsx | doc only |
| I2 | Surface chooser: keyboard-only signal not read | NOT STARTED | Keyboard signal | S | n | lib/island/compact.ts | code checked (compact exists) |
| I3 | Held layer on touch (long-press) and held live activities on phone | NOT STARTED | Held layer | M | n | lib/island | doc only |
| I4 | Command grammar ("scene 12", "day 3") and typed palette | NOT STARTED | Grammar (no parseCommand; CommandPalette exists) | M–L | n | components/shell/CommandPalette.tsx | code checked |
| I5 | Keys beside every island action (step c) | HALF-BUILT | Keys column in coverage reference; island display not confirmed | S | n | lib/island/slots.ts; island-coverage.md | doc only |
| I6 | Suite-wide undo: redo outside text boxes; more actions | HALF-BUILT | Schedule-only undo; reload survival | M | n | lib/os/undo.ts; components/shell/UndoKeys.tsx | code checked |
| I7 | Ten fast-path slots: Share, Note, Live and Undo/Back have no actions | HALF-BUILT | Actions for slots; O/P not in slots | S–M | n | lib/island/slots.ts (no undo slot) | code checked |
| I8 | Shortcuts overlay: Studio and Lounge chords onto the table | HALF-BUILT | Remaining tool chords | S–M | n | lib/os/chords.ts | doc only |
| I9 | Tool-by-tool screen pass, Editor and Studio schedule first | NOT STARTED | Pass | L | n | - | doc only |
| I10 | Four-class screen contract (one-page map per class) | NOT STARTED | Maps | M | n | - | doc only |
| I11 | Per-account slot-use counting | NOT STARTED | Local counting | S | n | - | doc only |
| I12 | Island replaces the tab bar on phones | OWNER-BLOCKED | Confirm after trying island_v2 (lib/flags.ts) | - | n | - | doc only |
| I13 | Owner answers 2 and 3 (ten fast-path actions) | OWNER-BLOCKED | Owner | - | n | - | doc only |
| I14 | Phone three-detent sheet; mirrored primary action | NOT STARTED | Sheet | M | n | - | doc only |
| I15 | Twelve areas with no stage | NOT STARTED | Stages for Today, Hub, Soundtrack, Settings, etc. | M | n | lib/island/routes.ts | doc only |

## Section K: 2026-11-03 community plan (superseded by 2026-11-18 one-home)

| ID | Item | State | Exact missing piece | Size | Mig | Main files | Confirmed |
|---|---|---|---|---|---|---|---|
| J1 | Whether the Lounge keeps its own island entry | OWNER-BLOCKED | Owner decision | - | n | - | doc only |
| J2 | Dead island route "Community" | NOT STARTED | Remove route case | S | n | lib/island/routes.ts lines 57–60 | code checked |

## Section L: 2026-11-07 information architecture and sound plan

| ID | Item | State | Exact missing piece | Size | Mig | Main files | Confirmed |
|---|---|---|---|---|---|---|---|
| K1 | Editor rail: four sections; centre Stats retired; phone Tools sheet | NOT STARTED (unverified) | Rail reshape; no Insights/History label found | M | n | components/editor | code checked (inconclusive) |
| K2 | Step 1: Sound section; "Audio Engine" label removed | NOT STARTED (unverified) | Confirm step 1 | S | n | components/editor/SoundPanel | doc only |
| K3 | Step 3: scene card shows its music | NOT STARTED | Card | S–M | n | - | doc only |
| K4 | Step 5: Production 36 views grouped; Scenes opens the editor scene card | NOT STARTED (unverified) | Grouping and shared card | M | n | components/studio | doc only |
| K5 | Step 6: tool strip over keyboard for every writing surface | NOT STARTED (unverified) | Strips | M | n | components/phone | doc only |
| K6 | Table read ↔ music: cue plays under table read; ducking | NOT STARTED (unverified) | Ducking and cue playback | M | n | components/audio | doc only |
| K7 | Four rail sections, Stats leaves centre, Spotify not default: owner confirms | OWNER-BLOCKED | Owner confirmation | - | n | - | doc only |

## Section M: 2026-11-07 phone experience plan

| ID | Item | State | Exact missing piece | Size | Mig | Main files | Confirmed |
|---|---|---|---|---|---|---|---|
| L1 | Editor: Board and Outline on phone; Find/Replace as sheet; table read controls; hardware keyboard check | NOT STARTED | Phone editor views | S–M | n | app/(suite)/editor/page.tsx | doc only |
| L2 | Studio: tabs as sheet or segmented bar; forms above keyboard | NOT STARTED (unverified) | Tab sheet | M | n | components/studio | doc only |
| L3 | Studio stripboard as horizontal-only view | NOT STARTED | Landscape stripboard | M | n | components/studio/production | code checked |
| L4 | Landscape keyboard hides focused field (Studio, Profile, Settings, Jobs) | NOT STARTED (unverified) | Fix and check | S | n | - | doc only |
| L5 | Lounge call controls on phone | NOT STARTED (unverified) | Call controls | M | n | components/lounge | doc only |
| L7 | Real iPhone pass per slice | DEVICE-ONLY | Device | - | n | - | doc only |
| L8 | Phone audit CI check made required | OWNER-BLOCKED | Required-check decision | - | n | .github/workflows/mobile-audit.yml line 10 | code checked |

## Section N: 2026-11-08 portfolio upgrade plan

| ID | Item | State | Exact missing piece | Size | Mig | Main files | Confirmed |
|---|---|---|---|---|---|---|---|
| M1 | Cover upload per piece (images and PDFs to storage, preview) | NOT STARTED | Upload | M | n | components/portfolio | code checked (link only) |
| M2 | Library item chosen to publish as a portfolio piece | NOT STARTED (unverified) | Library link | M | n | - | doc only |
| M3 | Festivals from Distribution on the person page | NOT STARTED | Festivals | M | n | - | doc only |
| M4 | Verified credits: request-to-be-added flow; label | HALF-BUILT | Confirmed credits shown; request flow missing | M | y | app/(public)/u/[handle]/page.tsx | doc only |
| M5 | Share image for the handle page | NOT STARTED | openGraph | S | n | app/(public)/u/[handle]/page.tsx | code checked |
| M6 | Views per piece (owner only, count only) | NOT STARTED | Counts | M | y | - | doc only |
| M7 | Curation: sections, hide, live-preview manage screen | HALF-BUILT | Pin and reorder built; sections and preview missing | M | n | components/portfolio | doc only |
| M8 | Stills and poster from project; piece linked or frozen | NOT STARTED (unverified) | Pull and freeze | M | n | - | doc only |
| M9 | Vimeo and Drive recognised; media preview before save | NOT STARTED (unverified) | Validator and preview | S | n | components/portfolio | doc only |

## Section O: 2026-11-08 records and scenes timeline plans

| ID | Item | State | Exact missing piece | Size | Mig | Main files | Confirmed |
|---|---|---|---|---|---|---|---|
| N1 | Keyboard map (arrows, Enter, T, F) and accessible names | NOT STARTED (unverified) | Keyboard map; minimap token found in SceneTimeline | S | n | components/audio/SceneTimeline.tsx | partly checked |
| N2 | "Read from here" from timeline detail | NOT STARTED | Table read entry | S–M | n | components/audio/SceneTimeline.tsx | code checked (no hit) |
| N3 | Tag target carried into Find | NOT STARTED (unverified) | Carry tag target | S | n | components/audio | doc only |
| N4 | Editor deep link "Open on the timeline" (`/soundtrack?scene=`) | NOT STARTED | Link and read param | S | n | components/editor | code checked |
| N5 | Phone detail in a bottom sheet (inline today) | NOT STARTED (unverified) | Sheet | S | n | components/audio/SceneTimeline.tsx | doc only |
| N6 | Browser spec at 393×852 and 852×393 | HALF-BUILT | sound-phone.spec exists; timeline spec and desktop unverified | S | n | e2e/sound-phone.spec.ts | code checked |
| N7 | Link table track↔many scenes (only if option 1 proves clumsy) | NOT STARTED | Deferred | M | y | - | doc only |

The records-linked plan (2026-11-08) has nothing left; see the stale list.

## Section P: 2026-11-08 soundtrack-home plan

| ID | Item | State | Exact missing piece | Size | Mig | Main files | Confirmed |
|---|---|---|---|---|---|---|---|
| O1 | Corner player slims to mini panel with "Open Sound" | NOT STARTED (unverified) | Mini panel | S | n | components/shell (GlobalAudioWidget) | not read |
| O2 | Library merges Project, SFX and uploads with filters and tag editor (2c) | NOT STARTED (unverified) | Merge | M | n | app/(suite)/soundtrack | doc only |
| O3 | Find: tag-to-scene on every result | NOT STARTED (unverified) | Button on results | S | n | components/audio | doc only |
| O4 | Tabs become three rooms (Find, Scenes, Library) | HALF-BUILT | SoundDeck and SceneTimeline exist; room tabs unverified | S | n | app/(suite)/soundtrack/page.tsx | code checked |
| O5 | Editor and Sound deep links (`/sound?scene=`) | NOT STARTED | Read scene param (none read) | S | n | app/(suite)/soundtrack/page.tsx | code checked |
| O6 | Phone layout of deck and rooms | HALF-BUILT | SoundPhone exists | S–M | n | components/audio/SoundPhone.tsx | code checked |
| O7 | Browser spec per room, both orientations | HALF-BUILT | sound-phone only | S | n | e2e/ | code checked |

## Section Q: 2026-11-09 project in two panes plan

| ID | Item | State | Exact missing piece | Size | Mig | Main files | Confirmed |
|---|---|---|---|---|---|---|---|
| Q1 | ToolHeader and next-step line on the Studio's views and production tools | HALF-BUILT | ToolHeader on production views (slice 3); next-step line and non-production tabs not confirmed | M each | n | components/studio/ToolHeader.tsx | code checked |
| Q2 | Project-aware pair picker in the split bar | HALF-BUILT | Pair remembered (lib/split/pair.ts); picker not confirmed | M | n | lib/split/pair.ts | code checked |
| Q3 | Editor and Studio share the scene card (3.42 step 5) | NOT STARTED | Shared card | M | n | - | doc only |
| Q4 | Browser spec: two panes, tile navigates other pane, both orientations | NOT STARTED (unverified) | Spec | S | n | e2e/ | doc only |
| Q5 | Owner uses it; every tool header matches the project page | DEVICE-ONLY | Owner use | - | n | - | doc only |

## Section R: 2026-11-11 nightly review plan

| ID | Item | State | Exact missing piece | Size | Mig | Main files | Confirmed |
|---|---|---|---|---|---|---|---|
| R1 | Owner: turn Copilot automatic review off | OWNER-BLOCKED | Repository setting | - | n | - | doc only |
| R2 | Owner: run once by hand, read first review, tune prompt | OWNER-BLOCKED | Run | - | n | scripts/nightly-review-prompt.md (not read) | doc only |
| R3 | Review of a PR on request by hand | NOT STARTED | Decision and build | S | n | .github/workflows/nightly-review.yml | doc only |
| R4 | Actions minutes: run checks on ready state, not every push | NOT STARTED | Workflow change | M | n | .github/workflows | doc only |

## Section S: 2026-11-13 reveal gate and role completeness map

| ID | Item | State | Exact missing piece | Size | Mig | Main files | Confirmed |
|---|---|---|---|---|---|---|---|
| S2a | F0: reporting and hiding on every shared surface incl. portfolio | NOT STARTED | Coverage | M | n | - | doc only |
| S2b | F0: rate limits and spend ceilings | NOT STARTED (unverified) | Limits | M | n | - | doc only |
| S2c | F0: restore rehearsed | OWNER-BLOCKED | Backup plan decision | S | n | BACKLOG 1 | doc only |
| S2d | F0: privacy, terms, deletion and export match the product | NOT STARTED (unverified) | Audit | S | n | lib/legal | doc only |
| S3 | F1: no silent loss in collaboration, offline, undo, restore; prod and staging match | NOT STARTED | Proof | L | n | - | doc only |
| S4 | F2: new user finds lane in first session | HALF-BUILT | Role-specific entry | M | n | - | doc only |
| S5 | F3: round trips keep names, numbering, notes, revision; person can take all data | HALF-BUILT | Round-trip proof; full data export | M | n | lib/scriptos (FDX, Fountain, PDF exist) | doc only |
| S6 | F4: offline capture syncs; printed output and QR scanned on paper | DEVICE-ONLY | Paper and device | - | n | - | doc only |
| S7 | F5: entitlements, plan limits, support and status, analytics; domain and payment decided | OWNER-BLOCKED | Decisions, then build | L | y | - | doc only |
| S8 | Freeze the launch roster (Tier 3 in claim; casting and locations) | OWNER-BLOCKED | Owner | - | n | - | doc only |
| S9 | Private evidence protocol across Tier 1, 2, 3 | OWNER-BLOCKED | People | - | n | - | doc only |
| S10 | Persistent home H1–H5 (30-day cohort) | NOT STARTED | Cohort and features | L | n | - | doc only |
| S11 | Prompt-to-production P1–P4 | NOT STARTED | AI on-ramp | XL | n | - | doc only |
| S12 | Live cross-role tests X1–X7 on one project | NOT STARTED | Tests | M each | n | - | doc only |
| S13a | R16 location address visible to the wrong people | NOT STARTED (unverified) | Visibility | S | n | - | doc only |
| S13b | R20 guest reaches material outside the review link | NOT STARTED (unverified) | Scope | S | n | - | doc only |

## Section T: 2026-11-17 graph column drop plan

| ID | Item | State | Exact missing piece | Size | Mig | Main files | Confirmed |
|---|---|---|---|---|---|---|---|
| T2 | Owner: keep the other four columns; rewrite BACKLOG 3.18(e) | OWNER-BLOCKED | Owner decision and doc edit | S | n | BACKLOG 3.18 | doc only |

## Section U: 2026-11-18 one-home plan

| ID | Item | State | Exact missing piece | Size | Mig | Main files | Confirmed |
|---|---|---|---|---|---|---|---|
| U1 | Both states checked by eye, phone and desktop | DEVICE-ONLY | Visual check | - | n | - | doc only |
| U2 | Portfolio preview shows everyone's public work, not the person's own | NOT STARTED | Product choice | S | n | components/home | doc only |

## Stale text (built on main, still written as open)

- 3.56: "The CRDT is only the `scripts.yjs_state` column": Y.Text is used in lib/scriptos/cowriting.ts and sync.ts.
- 3.56: "rename-ripple spec (E0) is a fixme": no fixme or test.skip exists in e2e.
- 3.55: useScriptCharacters has no stale-response guard: fixed (keyed by scriptId).
- 3.55: Cmd/Ctrl-click back link: taskbar checks modifiers at line 719; pill unchecked.
- 3.50: pending or declined invitee reads the project: fixed in step 3b (migration 20261114000200), per the plan.
- 3.56: "no per-surface phone browser specs": several phone specs exist.
- 3.56 and soundtrack plan: Moods tab retired (SceneTimeline replaces it, per scenes plan).
- Soundtrack plan: "Listen without Premium" section built (components/audio/ListenWithoutPremium.tsx).
- Soundtrack plan: tagging limited to owner and writers built (migration 20261108000000).
- Portfolio plan: craft filter, sitemap (app/sitemap.ts), PDF one-sheet (PrintOneSheetButton), directory, project page /shared built.
- Portfolio plan: "pin and reorder" built per STATE.
- Records-linked plan: built (scene_ids in views and StudioContext).
- Cavern plan: Dive removed 2026-11-18 (3.43); journey.ts still has a Dive comment.
- Two panes plan: lib/split/offer.ts and companionOf built.
- Graph column drop plan: scenes.cast_list dropped (migration 20261117200000); the body's table predates it.
- Competitor parity: schedule versions, budget fringes, call-sheet safety (hospital, Text it), FDX scene numbers and length, Excel budget export built.
- Play plan: free project (phased flag), Notes Overview, checklist built.
- Notification plan: quiet hours, release_held, shoot-soon permit (slice 3a) built.
- Nightly review plan: workflow, lib and scripts built.
- Island plan: compact dock (island_v2), chords.ts, slots.ts, undo first slice built.
- Phone plan: tab bar rides keyboard (2026-11-15) and lines-learning built.
- Role-suites audit: performer surfaces, review links, package for editor, director card built.
- Reveal gate: nightly e2e fix (2026-11-13) per 3.49.
- Completeness map: "e2e failed every night 2026-11-02 to 11-13" is fixed per 3.49.

## Not read

- Session notes under .cavern-intelligence/sessions/ (grep hits only).
- scripts/nightly-review-prompt.md and most component bodies named above (grep hits only, not read in full).
- Migration bodies (checked by name and grep only).
- Plans outside 2026-11-* except where 3.56 cites them (plan 5 dynamic step config; plan 10 link layer).
- No tests, builds or browser runs.
