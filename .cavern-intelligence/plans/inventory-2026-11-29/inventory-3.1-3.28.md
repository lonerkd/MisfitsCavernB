# INVENTORY: open items in .cavern-intelligence/backlog-detail.md, origin/main b812e57a (fetched 2026-11-29)

Read-only: no edits, builds, tests or servers. File paths in the table are relative to the checkout (origin/main). "code" = checked by grep/ls on origin/main (existence or absence, not run). "doc" = taken from the item text only.

NOTE ON SCOPE: backlog-detail.md has no entries 3.2–3.12, 3.17, 3.19, 3.29–3.31 (none are open there). The whole file (483 lines) was read, so sections 1 and 2 and every 3.x entry in range were read.

## Rows (ID | item | state | missing piece | size | migration | main files | how confirmed)

| ID | Item | State | Exact missing piece | Size | Migration | Main files | Confirmed |
|---|---|---|---|---|---|---|---|
| R1 | §1 Supabase usage | OWNER-BLOCKED | Decide trim or Pro (grace period banner) | S | n | none | doc |
| R2 | §1 Vercel usage | OWNER-BLOCKED | Decide Pro if deploy volume is still too high (ignoreCommand already built) | S | n | scripts/vercel-ignore.sh | code (exists, test exists) |
| R3 | §1 GitGuardian | OWNER-BLOCKED | Mark 2 incidents false positive; delete 2 throwaway e2e accounts in production | S | n | none (dashboard) | doc |
| R4 | §1 / 3.15 SMTP sender | OWNER-BLOCKED | Custom SMTP in Supabase Auth; no SMTP config in repo | S | n | supabase/config.toml | code (absence) |
| R5 | §1 password-reset redirect | OWNER-BLOCKED | Add /auth/reset to Redirect URLs; send one production reset email to check | S | n | none (dashboard) | doc |
| R6 | §1 lawyer review | OWNER-BLOCKED | Review /privacy and /terms (lib/legal names operator) | M | n | lib/legal/legal.ts | doc |
| R7 | §1 mobile-audit required | OWNER-BLOCKED | Make mobile-audit required in ruleset; claude-review still not required | S | n | .github/workflows/mobile-audit.yml | code (exists) |
| R8 | §1 auto-merge (optional) | OWNER-BLOCKED | Turn on GitHub auto-merge | S | n | none | doc |
| R9 | §1 leaked-password protection | OWNER-BLOCKED | Supabase Auth › Passwords toggle (advisor WARN) | S | n | none | doc |
| R10 | §1 old stashes stash@{1}, stash@{2} | DEVICE-ONLY | Review on the Windows machine; move anything not on main to a branch, then drop | S | n | none | doc |
| R11 | §1 stale remote branches | OWNER-BLOCKED | Delete claude/backlog-index, claude/governance-budget, claude/rules-merge, claude/world-building-wip (probably); decide cavern-offline, claude/tool-breadth; look at claude/mobile-audit-call, claude/notif-digest, claude/one-home, claude/sound-batch, one dependabot branch. Cloud returns 403 | S | n | none | doc |
| R12 | §2 onset-offline spec on Windows Chromium 1228 | DEVICE-ONLY | Check on second Windows machine or newer Chromium before calling it a bug | S | n | e2e/onset-offline.spec.ts | doc |
| R13 | 3.1 dev-toolchain advisories | NOT STARTED (upstream-blocked) | npm audit still reports braces (dev only); fix needs Tailwind 4 or eslint-config-next move. package.json still tailwindcss ^3.4.0 | S (when upstream moves) | n | package.json, package-lock.json | code |
| R14 | 3.13 App Store app (Capacitor) | NOT STARTED | No @capacitor in package.json; needs Apple Developer account (owner) | L | n | package.json | code (absence) |
| R15 | 3.13 Sign in with Apple | NOT STARTED | Required by App Store listing with Discord sign-in; no Apple auth code | M | n | app/(suite)/auth, lib/supabase | code (absence) |
| R16 | 3.13 PWA on a real iPhone | DEVICE-ONLY | Install, open without chrome, offline on set, call-sheet push arriving as notification | S | n | public/manifest.webmanifest, public/sw.js, components/mobile/InstallHint.tsx | code (files exist) + doc |
| R17 | 3.14 reporting from more places | NOT STARTED | Report from portfolio pieces and media | M | y | lib/supabase/reports.ts | doc |
| R18 | 3.14 guard remaining tables | NOT STARTED | Hub posts, reactions, crew invites, per-record production tables not guarded by moderation | M | y | supabase/migrations (new) | doc |
| R19 | 3.14 hide profile name/avatar | NOT STARTED | Only suspension hides an author now | S | y | app/(suite)/admin/reports | doc |
| R20 | 3.14 hide shared portfolio link | NOT STARTED | Moderation cannot hide an explicitly shared portfolio link | S | y | portfolio tables | doc |
| R21 | 3.14/3.15 redact message | NOT STARTED | Redact `message` too if a message ever carries a value (stacks already redacted) | S | y | lib/errors/redactStack.ts | code (file exists) |
| R22 | 3.14 brief-question admin | NOT STARTED | Changing kind of an unanswered question; audit-log entry when a label or phase is edited | S | y | /admin/brief-questions | doc |
| R23 | 3.14 opening to strangers | OWNER-BLOCKED | Owner decision on when the network opens to strangers (moderation tools are built) | S | n | none | doc |
| R24 | 3.15 branded auth email | OWNER-BLOCKED | Needs custom SMTP and a domain (see R4) | S | n | none | doc |
| R25 | 3.15 opt-in email | NOT STARTED | Email for call sheets issued/changed and job responses honouring notification_prefs; e2e with mail catcher. No send path exists | M | y | lib/notifications/*, supabase/functions | code (no email sender in lib/app/supabase/functions) |
| R26 | 3.16 LICENSE wording | OWNER-BLOCKED | Lawyer OK on LICENSE | S | n | LICENSE | code (exists) + doc |
| R27 | 3.16 signed commits | OWNER-BLOCKED | Owner setup | S | n | none | doc |
| R28 | 3.16 first v* tag | OWNER-BLOCKED | Owner cuts first release tag (release.yml, CHANGELOG.md exist) | S | n | release.yml, CHANGELOG.md | code (exist) + doc |
| R29 | 3.18 shoot days keyed by shoot_day_id | OWNER-BLOCKED | Design call: renumbering. Views (on set, call sheet, breakdown, money, production report, cast breakdown, continuity, casting, public call page) still key on integer shoot day; shoot_day_id only on scene_schedule in baseline | L | y | supabase/migrations/20260926000000_baseline.sql; lib/film/dates.ts | code |
| R30 | 3.18 scenes.location text cutover | NOT STARTED | scene-sync writes and a fallback reads scenes.location text | M | y | lib/supabase sync_script_scenes | doc (3.56) |
| R31 | 3.18 (d) editor on the graph | HALF-BUILT | Planned hooks absent (useScriptDocument, useScriptSelection, useEditorPanels, useFilm); app/(suite)/editor/page.tsx still monolithic; E0 rename-ripple spec is a fixme; CRDT is only the yjs_state column. (E1 decomposition, E2 read graph, E4 write graph, E5 margin links per plan) | L–XL | n | app/(suite)/editor/page.tsx | code (hooks absent) + doc |
| R32 | 3.18 E4 offline queue for editor row writes | NOT STARTED | Offline queue for row writes beyond scripts | M | n | lib/scriptos offline queue | doc |
| R33 | 3.18 E5 note dot follows its line | NOT STARTED | Dot position stored as line number; follow line through edits | S | n | components/editor | doc |
| R34 | 3.18 drop internal.cast_list_backup | OWNER-BLOCKED | Owner step, about 2026-12-17 (created 2026-11-17) | S | y | supabase/migrations 20261117 | doc |
| R35 | 3.20 real script PDFs | OWNER-BLOCKED | Owner sends text PDFs, a scan, a two-column dual-dialogue PDF to measure reader | S | n | lib/scriptos/pdf reader | doc |
| R36 | 3.20 scanned PDFs (OCR) | NOT STARTED | A scan is reported as "no text", never OCR'd (no OCR built) | L | n | PDF reader | doc |
| R37 | 3.21 B4 profile: headings, transitions | NOT STARTED | Document profile does not yet learn heading or transition style | M | n | lib/scriptos (profile) | doc |
| R38 | 3.21 inline patterns | NOT STARTED | ~95 inline patterns in parser.ts and normalize.ts still not named as thresholds/reference | S–M | n | lib/scriptos/parser.ts, normalize.ts | doc |
| R39 | 3.21 profile facets measured on real scripts | OWNER-BLOCKED | Needs real scripts before heading/transition style is built | M | n | lib/scriptos | doc |
| R40 | 3.21 NAME: form for podcast | NOT STARTED | Inline `NAME: speech` form read only by editor/Studio podcast path; the reader lacks it | S–M | n | lib/scriptos | doc |
| R41 | 3.21 translation-workload report (for 4.3) | NOT STARTED | Report of languages per script | S | n | lib/scriptos/knowledge.ts | code (knowledge.ts exists) + doc |
| R42 | 3.21 language carried through conversation | NOT STARTED | Scripts tag only the first cue | S | n | lib/scriptos | doc |
| R43 | 3.21 years and layers as scene columns | NOT STARTED | Columns on scenes for the Studio | S–M | y | supabase/migrations (new) | doc |
| R44 | 3.21 (B7) breakdown memory prior | NOT STARTED | breakdown_memory() across projects as a weaker prior | S | n | lib/scriptos/suite-priors.ts | code (file exists) + doc |
| R45 | 3.21 (B7) scenes' confirmed story time | NOT STARTED | Confirmed story time for day rollovers | S | n | lib/scriptos | doc |
| R46 | 3.21 (B7) hook reloads on focus | NOT STARTED | Breakdown edits reach the editor on focus, not live | S | n | Studio context hook | doc |
| R47 | 3.21 (B7) measure on private corpus | OWNER-BLOCKED | Needs a project with a breakdown in the private corpus | S | n | .private-corpus (git-ignored) | doc |
| R48 | 3.21 (B9) stripboard and shots use confidence | NOT STARTED | Stripboard and shots do not use the reading confidence | S | n | components/studio stripboard | doc |
| R49 | 3.21 (B8) renames and per-writer memory | NOT STARTED | Line overrides exist; renames and per-writer memory do not | M | y? | reading_line_overrides, reading_corrections | doc |
| R50 | 3.21 done-when | OWNER-BLOCKED | Corpus matrix weakest cell above 0.9 on text, PDF, blank-free, and a private real-script corpus agreeing; needs real scripts | M | n | lib/scriptos/corpus | doc |
| R51 | 3.21 blank-free action limit | OWNER-BLOCKED | Action under speech F1 ~0.6 with no earlier draft; needs a person's hand-labelled real script or correction | M | n | lib/scriptos | doc |
| R52 | 3.22 format-aware exports (text, Fountain, FDX, PDF) | NOT STARTED | Exports read without the script's format | M | n | lib/scriptos/export.ts | code (file exists) + doc |
| R53 | 3.22 podcast/outline element mapping | DEVICE-ONLY | Mapping must be checked in Final Draft (the real software) before building | M | n | lib/scriptos/fdx-export.ts | doc |
| R54 | 3.22 context to other callers | NOT STARTED | Pitch deck script scan, Spotify mood, editor Normalize, brief, Cavern journey, version diff do not use the shared context | S each | n | lib/scriptos/reading-context.ts | doc |
| R55 | 3.22 previous draft = latest locked revision only | NOT STARTED | Revision before it and versions sent for review not used (product choice) | S–M | n | lib/scriptos/previous-draft.ts | code + doc |
| R56 | 3.22 (c) other callers | NOT STARTED | Context for callers where it does not affect scenes | S | n | lib/scriptos | doc |
| R57 | 3.23 View as a named crew member | HALF-BUILT | Role/craft preview built (viewAs.ts, 3.50 step 6); a view as a specific named member is not confirmed | S | n | lib/os/viewAs.ts | code |
| R58 | 3.23 ownership surfaces read the same store | NOT STARTED | Any surface deciding ownership itself should read lib/os/viewAs.ts | S | n | lib/os | doc |
| R59 | 3.23 platform-wide broadcast | OWNER-BLOCKED | Needs email first (R24/3.15) | M | n | none | doc |
| R60 | 3.23 owner dashboard: unacknowledged call sheets | NOT STARTED | change_acknowledgements and ChangeAckBar exist; YourDay does not read it | S | n | components/community/YourDay.tsx | code (YourDay has no change_acknowledgements read) |
| R61 | 3.23 owner dashboard: budget overruns | NOT STARTED | Over-budget alert exists; dashboard does not show it | S | n | components/community/YourDay.tsx | code + doc |
| R62 | 3.23 /admin stats beside dashboard | NOT STARTED | Admin stats beside the owner dashboard | S | n | app/(suite)/admin | doc |
| R63 | 3.25 scenes carry the beat | NOT STARTED | Beat as a column or entity link so the Studio sees it, not only script text | S | maybe | lib/story/interview.ts | doc |
| R64 | 3.25 structure feeds Outline coverage | NOT STARTED | Interview keeps its own structure picker; not wired to Outline coverage check | S | n | components/story/StructurePicker.tsx, components/editor/EditorCenterViews.tsx | code |
| R65 | 3.25 contributors answer | OWNER-BLOCKED | Table write policy is owner-only; decision needed | S | y | tests/integration/story-interviews.test.ts | doc |
| R66 | 3.25 first-run path | NOT STARTED | Interview as a first-run path for a new project | S | n | app routes | doc |
| R67 | 3.26 apply template from outline view | NOT STARTED | Not confirmed present (StructurePicker and checkCoverage are used in EditorCenterViews; applying from the outline is not shown) | S | n | components/editor/EditorCenterViews.tsx | code (unverified) |
| R68 | 3.26 branching structures for games | NOT STARTED | Branching template type | M | n | lib/story/structures.ts | code |
| R69 | 3.26 beats survive reload | NOT STARTED | Not confirmed by a spec | S | n | e2e/story-interview.spec.ts | doc (unverified) |
| R70 | 3.27 license decision | OWNER-BLOCKED | Decide with lawyer (permissive, AGPL, or BSL); LICENSE is proprietary today | M | n | LICENSE | code + doc |
| R71 | 3.27 (b) entitlements layer | NOT STARTED | One place for plan limits; no plan or limit concept anywhere | M | y | none (grep for entitlement/plan_limit/storage_limit in lib, app, supabase: empty) | code (absence) |
| R72 | 3.27 (c) pre-publication pass | NOT STARTED | Personal data in docs and session notes, third-party fonts/assets, final secret scan (secret-scan.yml exists) | M | n | .github/workflows/secret-scan.yml | code + doc |
| R73 | 3.28 L3 screenshot attachment | NOT STARTED | Support cases have no screenshot attachment | S–M | maybe | app/(suite)/hub/help | doc |
| R74 | 3.28 L3 email on answers | OWNER-BLOCKED | Needs 3.15 email | S | n | none | doc |
| R75 | 3.28 L4 show production media | NOT STARTED | Case study does not show the production's media | S | n | hub case studies | doc |
| R76 | 3.28 L5 per-channel mute and pin | NOT STARTED | No data yet for mute/pin | M | y | Lounge channels | doc |
| R77 | 3.28 L5 voice roster for non-members | NOT STARTED | Roster exists only inside the call | S | n | lib/webrtc | doc |
| R78 | 3.28 five owner decisions | OWNER-BLOCKED | Decisions in plans/2026-10-25-lounge-overhaul.md last section (not read) | S | n | plans/2026-10-25-lounge-overhaul.md | doc |

## Counts (in-scope rows, 78 total: §1 and §2 = 12, 3.x = 66)
- HALF-BUILT: 2 (R31, R57)
- NOT STARTED: 45
- OWNER-BLOCKED: 27
- DEVICE-ONLY: 4 (R10, R12, R16, R53)
- Retired, not counted: 3.24 (SFU; owner retired 2026-11-22; mesh cap of 8 confirmed in lib/webrtc/mesh.ts, MAX_VOICE_PARTICIPANTS = 8).

## Stale text (said open but built or decided, or the reverse)
- 3.18 "Still open" sentence still lists (c) mentions in documents/notes and the Lounge. Documents/notes mentions were built 2026-11-19; Lounge mentions were decided not to build (2026-11-19). The "character_name still on calls" line is also superseded by the 2026-11-26 cutover (printed label stays).
- 3.20 "no classifier gap is pinned" is correct. lib/scriptos/parser-gaps.test.ts has "it.fails" only in a comment.
- 3.23 "view as ... the next step beyond Crew" is partly built (role/craft preview, lib/os/viewAs.ts).
- 3.28 L2 "production admins-only until the owner graduates the flag" is stale: flags retired 2026-11-21; lib/flags.ts has no hub_status.
- 3.24 is marked retired but its body still says "Left: (a)". Retired, nothing to build.
- Out-of-range, noticed: 3.56 says the editor's ?scene= is not read; app/(suite)/editor/page.tsx:796 reads it (sceneParam). 3.55's shoot-soon permit day_number issue appears addressed in migration 20261123000300 (selects d.day_number; key not confirmed).
- Built and skipped (not listed as open): 3.13 PWA, Web Push, install coaching; 3.14 slices 1–3 and admin pass; 3.16 licence/security/ADR/coverage/secret scan/SBOM/conventional commits; 3.18 steps 1–3, column cutover, casting-by-character, link layer; 3.20 B9; 3.21 most rungs, reader knowledge panel; 3.22 (a) and (b); 3.23 announcements and invites; 3.25 interview; 3.26 seven structures and the coverage check; 3.28 L0, L1, L3 (built behind a flag, now retired), L4, L5 (built 2026-11-21), L6.

## Plans
Scanned for status lines and unchecked boxes only. Unchecked boxes: 36, all in plans/2026-10-10-film-graph-1-days-and-places.md (its steps 1–3 are built, so these look stale). Read by lines: 2026-10-12-the-deep-brain, 2026-10-17-admin-brief-questions ("Not built" section), 2026-10-27-graph-cutover-audit (line 65), 2026-10-27-link-layer-and-card (headings and decisions), 2026-11-02-island-at-every-size (status lines), 2026-11-07-phone-experience (line 24), 2026-11-08-portfolio-upgrade (lines 58, 62), 2026-11-08-scenes-timeline (line 92), 2026-11-08-the-cavern-experience (lines 57, 62, 81), 2026-11-13-role-model (lines 73, 103, 115, 119), 2026-11-15-role-suites-audit (lines 82–83), 2026-11-17-graph-column-drop (lines 9, 48), 2026-11-22-competitor-parity (line 29), 2026-11-22-notification-system (line 32), 2026-11-22-play-and-everything-app (headings and first items).

## Did not read
- Plans not read in full: 2026-10-10-film-graph-1 (checkboxes only), 2026-10-11-editor-integration (E0–E6 plan; R31/R32 rely on the item text), 2026-10-25-lounge-overhaul (R78 relies on the item text), 2026-10-27-ad-and-copy, 2026-10-27-guest-review-and-phases, 2026-11-03-community-page, 2026-11-07-information-architecture-and-sound, 2026-11-08-records-linked-to-the-graph, 2026-11-08-soundtrack-home, 2026-11-09-project-in-two-panes, 2026-11-11-nightly-review, 2026-11-13-reveal-gate, 2026-11-13-role-completeness-map, 2026-11-18-one-home, 2026-11-13-role-model (beyond the lines above), 2026-11-15-role-suites-audit (beyond the lines above), the rest of the 2026-11-22 plans, 2026-11-02 and 2026-10-12 (beyond status lines).
- Not read: wishlist-ranking.md, restructure-proposal.md, bible/audit-2026-11-07.md, adr/0008 body, sessions/ notes, bible/inventory.md.
- Code was checked by grep and ls only. No tests, builds, or behaviour checks were run. Stash list on this machine not checked (R10 is device-only).
