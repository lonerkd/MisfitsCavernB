# Inventory of unfinished work (origin/main b812e57a)

READ-ONLY INVENTORY, from origin/main (b812e57a, fetched). Nothing edited, committed, built or tested. Every wishlist row was checked against code by grep unless the last column says "doc only". "Doc only" means the claim comes from backlog-detail.md or wishlist-ranking.md and the code for it was not opened.

STATE KEY: NOT STARTED = nothing in code. HALF-BUILT = some of it is in code. OWNER-BLOCKED = needs an owner decision, account, service, content or money. DEVICE-ONLY = needs a real device or a real app to check.
SIZE: S = hours, M = a session, L = several sessions.

## A. Wishlist items 4.1-4.15 (backlog-detail.md section 4 and wishlist-ranking.md), one row per unfinished piece

ID | item | state | exact missing piece | size | migration | main files | how confirmed

W4.1-01 | Recording activity (Capture voice memo / clip on the island) | NOT STARTED | Activity kind 'recording' exists in the type but nothing registers it; Capture's recorder stops on unmount; needs the recorder moved to a suite-level provider and the phone tab-bar pill to show activities (a product call) | M-L | n | components/mobile/Capture.tsx; lib/island/activityStore.ts; components/island/IslandActivity.tsx | code
W4.1-02 | Pending undo on the island (O slot) | NOT STARTED | No island registration of the undo state | S | n | lib/os/undo.ts; lib/island/slots.ts | code
W4.1-03 | Undo that survives a reload | NOT STARTED | History is in memory only | S | n | lib/os/undo.ts | doc only
W4.1-04 | Redo outside text boxes | HALF-BUILT | Chord 'redo' is registered (Ctrl/Cmd+Shift+Z) but the suite undo has no redo; the editor handles redo only in its textarea | S | n | lib/os/chords.ts:25; lib/os/undo.ts; app/(suite)/editor/page.tsx:735-737 | code
W4.1-05 | More registered undo actions (rename location, budget edits, tasks) | NOT STARTED | Only scene move, scene status and auto-schedule register | S each | n | lib/os/undo.ts and callers | doc only
W4.1-06 | On-set "Wrap" held activity (with a Wrap button) | NOT STARTED | On-set line is in the rest pill only; no activity registered for it | S | n | lib/island/onset.ts; lib/island/useOnSet.ts; lib/island/activityStore.ts | code
W4.1-07 | Music: album art on the island | NOT STARTED | Track name, artists, bar, Pause/Play, Next exist; no art | S | n | lib/island/musicActivity.ts | doc only
W4.1-08 | Music: check against a real Spotify Premium account | OWNER-BLOCKED | Needs an owner Premium account; unit tests only | S | n | lib/os/SpotifyContext.tsx; lib/island/musicActivity.ts | doc only
W4.1-09 | Uploads: retry when the network drops mid-upload | NOT STARTED | Cancel exists; no retry path | S | n | lib/island/uploads.ts; lib/supabase/uploadProgress.ts | doc only
W4.1-10 | island_v2: graduate the flag beyond admins in production | OWNER-BLOCKED | Flag is 'admins' in production; owner has not tried it on live data | S | n | lib/flags.ts:21-27; lib/island/useIslandSurface.ts | code
W4.1-11 | island_v2: try on a real narrow window and a small touch tablet with a keyboard | DEVICE-ONLY | Step 1 (compact dock) is built behind the flag; never run on real hardware | S | n | lib/island/compact.ts; lib/island/useIslandSurface.ts | doc only
W4.1-12 | Island at every size, step 0: Studio views inside the Studio, and the old-vs-new screenshot comparison | NOT STARTED | Doc says left (S) | S | n | components/island; app/(suite)/projects | doc only
W4.1-13 | Island at every size, steps 2-4: one core, action registry, command grammar, bottom thumb zone, long-press held layer, tool-by-tool pass | NOT STARTED | No detent, thumb-zone or long-press code in lib/island or components/island; plan order is audit, dock, core, registry, tool pass | L | n | lib/island/*; components/island/*; plans/2026-11-02-island-at-every-size.md | code
W4.1-14 | Island slots: Lounge Live (join voice) and every other page or Studio view registering actions | NOT STARTED | Only Note, Live (editor), Share and Undo are registered | S-M | n | lib/island/slots.ts; app pages | doc only
W4.1-15 | Live, Share and Undo slot specs run in a real browser | HALF-BUILT | Code is in; not yet pressed in a browser (specs to write against the local stack) | S | n | e2e/ (island specs) | doc only
W4.2-01 | Discord servers list and real server stats (guilds OAuth scope) | NOT STARTED | No 'guilds' scope or server call anywhere; needs the Discord app configured | M | n | app/(suite)/auth/page.tsx; app/(suite)/auth/callback; app/api/discord/* | code
W4.2-02 | Presence / status on profiles | NOT STARTED | Not built | S-M | y | app/(suite)/profile/page.tsx | doc only
W4.2-03 | Discord roles mapped to suite roles | OWNER-BLOCKED | Product call: which side is the source of truth | M | y | none | doc only
W4.2-04 | Rich embeds when a script, pitch or call sheet is shared to Discord | NOT STARTED | /api/discord/notify posts plain channel messages; no embed builder | S | n | app/api/discord/notify/route.ts | code
W4.2-05 | Announcements bot (hosted) | OWNER-BLOCKED | Hosting and cost decision | M-L | n | none | doc only
W4.2-06 | Mirror of the Lounge and connected parts of the suite; project log and API (owner direction 2026-11-22) | OWNER-BLOCKED | Product calls: which parts mirror, direction, who may connect a server, API shape; not scoped | L | y | none | doc only
W4.2-07 | discord_signin_preview is off on previews | OWNER-BLOCKED | Flag is off on preview because Discord sign-in is not set up for staging (on in production) | S | n | lib/flags.ts:28-34; app/(suite)/auth/page.tsx:443 | code
W4.3-01 | Translate a script into 50+ languages | OWNER-BLOCKED | Needs a translation service and a chosen market; no translate or i18n code exists | L | y | none | code
W4.3-02 | Side-by-side bilingual view with formatting kept | NOT STARTED | The translation waits on W4.3-01; the view itself is buildable | M | n | components/editor | code
W4.3-03 | Translation memory and per-project glossary | NOT STARTED | Ours to build; no tables | M | y | none | code
W4.3-04 | Translator comments, review and approval, credits | NOT STARTED | Not built | M | y | none | doc only
W4.3-05 | Version sync: flag lines whose original changed | NOT STARTED | Not built | M | y | none | doc only
W4.3-06 | Export bilingual scripts | NOT STARTED | Not built | S-M | n | lib/scriptos/format-export.ts | doc only
W4.3-07 | Subtitles (SRT / VTT) from dialogue | NOT STARTED | Only the transcript importer parses SRT/WebVTT (lib/studio/transcript.ts); no export from dialogue | S | n | lib/studio/transcript.ts | code
W4.3-08 | Cultural-context notes | NOT STARTED | Not built | S | y | none | doc only
W4.3-09 | Suite interface in other languages (i18n) | OWNER-BLOCKED | Needs a market chosen first; no i18n library or locale code | L | n | app; components | code
W4.4-01 | Video tutorials library | OWNER-BLOCKED | Content needs an owner | M | y | none | doc only
W4.4-02 | Interactive lessons and exercises with feedback | OWNER-BLOCKED | Content needs an owner | L | y | none | doc only
W4.4-03 | Analysis of famous scripts, technique breakdowns, genre courses | OWNER-BLOCKED | Content and rights | L | n | none | doc only
W4.4-04 | Mentor matching from crew profiles and crafts | NOT STARTED | Buildable code part; 'mentor' appears only as a relationship kind | M | y | components/characters/RelationshipMap.tsx:27 | code
W4.4-05 | Group workshops and live Q&A on Lounge voice | NOT STARTED | Voice exists (8-person cap); no workshop model | M | n | lib/webrtc; app/(suite)/lounge | doc only
W4.4-06 | Certificates | NOT STARTED | Depends on lessons (W4.4-02) | S | y | none | code
W4.4-07 | Progress tracking and skill badges beyond writing | NOT STARTED | Badges exist only in lib/writing | M | y | lib/writing | code
W4.4-08 | Community challenges | NOT STARTED | Not built | M | y | none | code
W4.4-09 | Daily writing prompt | NOT STARTED | No prompt code found | S | y | none | code
W4.4-10 | Reading lists and industry news | OWNER-BLOCKED | Content owner needed | S | y | none | doc only
W4.4-11 | Masterclasses | OWNER-BLOCKED | Content and presenters needed | L | y | none | doc only
W4.5-01 | Google Images import | OWNER-BLOCKED | Licensing decision; Openverse is the path, Google is out unless the owner says otherwise | M | n | none | doc only
W4.5-02 | AI mood suggestions | OWNER-BLOCKED | Outside AI service | M | n | none | doc only
W4.5-03 | AI frame generation | OWNER-BLOCKED | Outside AI service | L | n | none | doc only
W4.5-04 | Stills straight from a film | OWNER-BLOCKED | TMDB stills need a commercial licence (free tier is non-commercial) | M | n | lib/references/films.ts | doc only
W4.5-05 | Search by description or look (semantic index) | OWNER-BLOCKED | Needs an index or service decision | L | y | none | doc only
W4.5-06 | A film's palette and posters | OWNER-BLOCKED | Depends on W4.5-04 licence | S | n | lib/references/films.ts | doc only
W4.5-07 | Pins in print / PDF and in the slideshow | NOT STARTED | Pins are not in print or the slideshow | S | n | lib/studio/board-slides.ts; components/boards/BoardSlideshow.tsx | doc only
W4.5-08 | Dragging a pin | NOT STARTED | Pin mode places pins; no drag | S | n | components/studio/boards/BoardsPanel.tsx | doc only
W4.5-09 | Per-person board grants (three levels today, not a list of people) | NOT STARTED | Not built | M | y | none | doc only
W4.5-10 | Pin position differs between the Studio crop and the shared page | NOT STARTED | One shared pin surface needed | S | n | components/studio/boards; app/(public)/b/[token]/page.tsx | doc only
W4.5-11 | Board made private: an open member keeps editable controls until reload | NOT STARTED | Revalidate on a mood_boards event | S | n | components/studio/boards | doc only
W4.5-12 | Share expiry computed in the browser, enforced by now() in the database | NOT STARTED | Send days; let the database add the interval | S | y | components/studio/boards/BoardsPanel.tsx; migration 20261127000500 | doc only
W4.5-13 | Crew-only pin flag excluded from get_shared_board | NOT STARTED | Pins are shown on the shared link today | S | y | get_shared_board (migration 20261127000510) | doc only
W4.6-01 | Cash flow by shoot day (now by week only) | NOT STARTED | Buckets are Monday-to-Sunday weeks | S-M | n | lib/studio/cash-flow.ts | code
W4.6-02 | Labour in the over-budget alert (expenses only today) | NOT STARTED | Alert counts committed and paid expenses only | S | n | supabase/migrations/20261121001000_over_budget_alert.sql | doc only
W4.6-03 | Cast and crew day rates x days (labour lines) | NOT STARTED | No day_rate on project_crew; only jobs.rate_type (hourly / fixed) | M | y | lib/studio/money.ts; project_crew | code
W4.6-04 | Location costs pulled from Locations into the budget | NOT STARTED | Not built | S | n | components/studio/production/LocationsView.tsx; lib/studio/money.ts | doc only
W4.6-05 | Equipment rental | NOT STARTED | Not built | M | y | none | doc only
W4.6-06 | Invoices | NOT STARTED | Not built; lib/roles/toolkit.ts says "No invoices" | M | y | lib/roles/toolkit.ts | code
W4.6-07 | Currencies (projects.currency, per-line rate) | NOT STARTED | Every amount is dollars; only USD formatting present | M | y | lib/studio/money.ts; components/studio/production/LocationsView.tsx:99 | code
W4.6-08 | Tax jurisdiction profiles (GST/HST, Alberta first) | OWNER-BLOCKED | Owner decides which jurisdictions | M | y | none | doc only
W4.6-09 | A true .xlsx export | NOT STARTED | Only SpreadsheetML 2003 (.xml) is built; no xlsx library | S-M | n | lib/studio/budget-sheet.ts | code
W4.6-10 | Spreadsheet export opened in Excel, Numbers or Movie Magic | DEVICE-ONLY | Never opened in any of them | S | n | lib/studio/budget-sheet.ts | doc only
W4.6-11 | Movie Magic Budgeting file | OWNER-BLOCKED | No public spec for the file | L | n | none | doc only
W4.6-12 | Admin screen for budget templates (edited in the database today) | NOT STARTED | Not built | S | n | budget_templates | doc only
W4.6-13 | Stripboard tooltip uses the shared costNote wording | HALF-BUILT | Stripboard keeps its own copy of the wording | S | n | stripboard component under components/studio/production | doc only
W4.6-14 | Union and guild tables, rate cards, fringe defaults per craft | OWNER-BLOCKED | Needs a producer to supply the data | M | y | none | doc only
W4.6-15 | Fringes on actuals, and a fringe on part of a line | NOT STARTED | Fringes apply to budget lines only | M | y | budget_items.fringe_amount | doc only
W4.7-01 | Multi-cursor | NOT STARTED | Editor is a textarea plus highlight layer; waits on the editor split | L | n | components/editor | code
W4.7-02 | Block (column) selection | NOT STARTED | Not built | M | n | components/editor | code
W4.7-03 | Macros | NOT STARTED | Not built | M | n | components/editor | code
W4.7-04 | Snippet expansion from a typed trigger | NOT STARTED | No trigger column on the stash | S | y | stash table (migrations) | code
W4.7-05 | Context-aware commands | NOT STARTED | Not built | M | n | lib/scriptos | doc only
W4.7-06 | Percentages of a script (page / scene / character filters in compare) | NOT STARTED | Not built | S | n | lib/scriptos/compare.ts | doc only
W4.7-07 | Command history and repeat | NOT STARTED | Not built (wishlist-ranking quick win) | S | n | lib/os (command palette) | doc only
W4.8-01 | Moving an arc beat as one write (two today) | HALF-BUILT | moveBeat returns renumbered pairs, written as two writes; a failure leaves a tie | S | n | lib/characters/arcs.ts:25 | code
W4.8-02 | Hide edit controls from crew who cannot shape the project | NOT STARTED | Buttons show; a refused write toasts | S | n | components/characters | doc only
W4.8-03 | Voice samples from a character's lines | OWNER-BLOCKED | Needs the voice service (W4.14-01) | M | n | none | doc only
W4.8-04 | Wardrobe from the breakdown's wardrobe elements | NOT STARTED | No wardrobe reference in characters code | S-M | n | components/characters; lib/characters | code
W4.8-05 | Relationship kinds per direction (mentor of / student of) | NOT STARTED | Kinds are one per pair | S | y | components/characters/RelationshipMap.tsx:27 | code
W4.8-06 | Arc beats linked to a scene id | NOT STARTED | Needs stable scene ids (film graph) | M | y | lib/characters/arcs.ts | doc only
W4.8-07 | Character warnings in the editor's Stats panel | NOT STARTED | Warnings show on cards and in Studio, not in Stats | S | n | components/editor (stats) | doc only
W4.8-08 | Shared (project-wide) dismissal of warnings | OWNER-BLOCKED | Owner decides whether co-writers see one person's dismissal | S | y | none | doc only
W4.8-09 | Phone-width pass on character cards | DEVICE-ONLY | Not checked by eye at phone width | S | n | components/characters | doc only
W4.9-01 | FDX round-trip corpus: a dozen real-shaped files (8 cases now) | HALF-BUILT | 8 cases in fdx-roundtrip.test.ts | M | n | lib/scriptos/fdx-roundtrip.test.ts | doc only
W4.9-02 | FDX notes, forced elements, transitions, page breaks, boneyard as real FDX elements | NOT STARTED | Kept as Fountain text inside Action or Transition paragraphs; no ScriptNote mapping | M | n | lib/scriptos/fdx-export.ts | code
W4.9-03 | Check the FDX mapping opens correctly in Final Draft | DEVICE-ONLY | Needs Final Draft | S | n | lib/scriptos/fdx-export.ts | doc only
W4.9-04 | Movie Magic Screenwriter import | NOT STARTED | Closed format; best-effort only | L | n | lib/scriptos/import.ts | code
W4.9-05 | Celtx import | NOT STARTED | Open format, first in the list | M | n | lib/scriptos/import.ts | code
W4.9-06 | Highland import | NOT STARTED | Open format | M | n | lib/scriptos/import.ts | code
W4.9-07 | RTF export | NOT STARTED | Not built | S | n | lib/scriptos/export.ts | code
W4.9-08 | ePub export | NOT STARTED | Not built | M | n | lib/scriptos/format-export.ts | code
W4.9-09 | HTML file export of a script | HALF-BUILT | Print-kit HTML exists (printHtml); no HTML file export | S | n | lib/print/kit.ts; lib/scriptos/format-export.ts | code
W4.9-10 | Intercut, montage, series of shots, flashback and dream formatting | NOT STARTED | INTERCUT is a transition keyword only; the others are not element types | M | n | lib/scriptos/parser.ts:36,46; lib/scriptos/pdfLayout.ts | code
W4.9-11 | Subtitled lines in another language | NOT STARTED | Blocked on W4.3-01 | M | n | none | doc only
W4.9-12 | A/B pages and locked pages with asterisks | NOT STARTED | Not built | M | n | lib/scriptos | code
W4.9-13 | Manual scene numbers such as 12A (text column) | NOT STARTED | scenes.scene_number is integer NOT NULL | M | y | supabase/migrations/20260926000000_baseline.sql:374 | code
W4.9-14 | Act breaks for TV | NOT STARTED | Not built (the three-act split is analytics only) | M | n | components/editor/ScriptAnalytics.tsx | code
W4.9-15 | Custom element styles | NOT STARTED | Not built | S-M | n | lib/scriptos/export-document-pdf.ts | code
W4.9-16 | Headers and footers with dynamic content | NOT STARTED | No header or footer in script export | M | n | lib/scriptos/export-document-pdf.ts; lib/scriptos/export.ts | code
W4.10-01 | One-liner report | NOT STARTED | Not built | S-M | n | lib/studio (breakdown print) | code
W4.10-02 | Location and props reports | NOT STARTED | Not built | M | n | lib/studio (breakdown print) | code
W4.10-03 | Proper PDF breakdown report set (printable sheets exist) | HALF-BUILT | Printable sheets exist; report set not built | M | n | lib/studio (breakdown print) | doc only
W4.10-04 | Suggested props, vehicles, wardrobe, VFX, stunts, animals from action lines (accepted, never auto-tagged) | NOT STARTED | Not built | M | n | lib/studio; components/editor/breakdown | code
W4.10-05 | Export to Movie Magic Scheduling and Gorilla | NOT STARTED | Closed formats; best-effort; no public spec | L | n | none | code
W4.10-06 | Automatic nearest-hospital lookup | OWNER-BLOCKED | Needs a places service and its cost | S-M | n | app/(suite)/call/[id]/page.tsx (safety fields) | doc only
W4.10-07 | Send call sheets by SMS from the server | OWNER-BLOCKED | Needs an SMS provider and its cost; the 'Text it' sms: link is built | M | n | components/studio/production/CallSheetsPanel.tsx | code
W4.10-08 | Schedule: a crew member with schedule.write can save and restore versions | NOT STARTED | UI keys on the owner | S | n | schedule versions UI | doc only
W4.10-09 | Schedule: compare two saved versions with each other | NOT STARTED | Compare is live vs saved only | S | n | schedule versions UI | doc only
W4.10-10 | Schedule: a label per restore in the activity feed | NOT STARTED | Not built | S | n | activity feed | doc only
W4.10-11 | Breakdown tab and categories phone pass; run breakdown-categories-phone spec on a local stack | DEVICE-ONLY | Look in a browser and run the spec locally; not yet run | S | n | e2e/breakdown-categories-phone.spec.ts | doc only
W4.11-01 | Map view | OWNER-BLOCKED | Map provider decision (OpenStreetMap tiles are free); no map library present | M-L | n | none (no map library) | code
W4.11-02 | Time period per world | NOT STARTED | No field | S | y | lib/world/world.ts | code
W4.11-03 | Technology level and magic system | NOT STARTED | No field | S | y | lib/world/world.ts | code
W4.11-04 | Currency, language and culture notes | NOT STARTED | No field | S | y | lib/world/world.ts | code
W4.11-05 | Weather and season (world) | NOT STARTED | No field; WeatherView is call-day weather, not world weather | S | n | components/studio/production/WeatherView.tsx | code
W4.11-06 | Day / night cycle in the world | NOT STARTED | No field | S | n | lib/world/world.ts | code
W4.11-07 | Shareable world database (public) | NOT STARTED | No public world route | L | y | app/(public) | code
W4.12-01 | Compare against an imported script or another script of the project (source picker) | NOT STARTED | Compare takes two revisions or the draft only | S | n | components/editor/CompareVersions.tsx | code
W4.12-02 | Version history of its own (script_versions) | NOT STARTED | Table exists; no app code reads or writes it; needs a decision | M | y | supabase/migrations/20260926000000_baseline.sql | code
W4.12-03 | Page-number change per scene (how each scene's page moved) | NOT STARTED | Compare reports page totals only | S | n | lib/scriptos/compare.ts:65 | code
W4.12-04 | Accept / reject per change inside Compare (review mode) | NOT STARTED | Review mode exists in the diff modal only | M | n | components/editor/CompareVersions.tsx; components/editor/DiffModal.tsx:20 | code
W4.12-05 | Three-way merge and branches | OWNER-BLOCKED | Owner decides whether branches are wanted; CRDT decision (ADR 0008) | L | y | none | doc only
W4.12-06 | Line-level move (a paragraph moved inside a scene reads as cut and add) | NOT STARTED | Not built | S | n | lib/scriptos/compare.ts | doc only
W4.13-01 | Sync status per document in lists | NOT STARTED | No per-document sync state in lists | S-M | n | app/(suite)/projects; components/studio | code
W4.13-02 | Download a whole project for offline | NOT STARTED | Not built | L | n | lib/studio; IndexedDB | code
W4.13-03 | Offline queue for actions beyond scripts | NOT STARTED | Only Capture's outbox (lib/pocket/outbox.ts) | M | n | lib/pocket/outbox.ts | code
W4.13-04 | Bandwidth-aware sync | NOT STARTED | No connection-quality check | S | n | lib/studio | code
W4.13-05 | Line-by-line conflict view | NOT STARTED | Conflict prompt is keep mine / take theirs only; lineDiff exists for compare | M | n | components/editor (conflict prompt); lib/scriptos/versiondiff.ts:5 | code
W4.13-06 | Real iPhone pass; splash screens; Add to Home Screen coaching (3.13) | DEVICE-ONLY | Needs a real iPhone | S-M | n | bible 01-shell gaps | doc only
W4.13-07 | Sign in with Apple (only if an App Store build ships) | OWNER-BLOCKED | Owner decision on the App Store | M | n | auth | doc only
W4.14-01 | Voice service: 50+ voices | OWNER-BLOCKED | Service to choose and pay for; consent and rights | L | n | lib/scriptos/tableRead.ts (browser voices only) | code
W4.14-02 | Emotion from parentheticals | NOT STARTED | Blocked on W4.14-01 | M | n | lib/scriptos/tableRead.ts | code
W4.14-03 | Ambience from scene headings; sound effects for action | NOT STARTED | Blocked on W4.14-01 | M | n | lib/scriptos/tableRead.ts | doc only
W4.14-04 | MP3 / WAV export of a read | OWNER-BLOCKED | Needs a voice service | M | n | none | doc only
W4.14-05 | Actor-reference voice (consent and rights first) | OWNER-BLOCKED | Owner consent and rights policy | L | y | none | doc only
W4.14-06 | More languages for voices | OWNER-BLOCKED | Needs a voice service | M | n | none | doc only
W4.14-07 | Listening together live | NOT STARTED | Lounge voice exists; buildable now | M | n | lib/webrtc; app/(suite)/lounge | doc only
W4.14-08 | Bookmarks, loops, notes during playback, comparing reads, pacing | NOT STARTED | Buildable now on the browser voices; only pause, resume and cancel exist | M | y | lib/scriptos/tableRead.ts | code
W4.14-09 | Scoring from the Soundtrack | NOT STARTED | Not built | M | n | soundtrack | doc only
W4.15-01 | Candidate attaches own photos when applying | NOT STARTED | Owner adds photos today; no applicant path | M | y | lib/supabase/casting.ts; casting_candidate_photos | code
W4.15-02 | Side-by-side candidate compare (photos, reels) | NOT STARTED | Not built | S-M | n | components/studio/CandidateShortlist.tsx | code
W4.15-03 | Per-slot sides in the audition day | NOT STARTED | Not built | S | n | components/studio/AuditionDays.tsx | doc only
W4.15-04 | Audition-day line in the schedule view | NOT STARTED | Not in the schedule view | S | n | schedule view | code
W4.15-05 | CandidateShortlist loads photos once per character (hoist or cache) | NOT STARTED | Performance refactor | S | n | components/studio/CandidateShortlist.tsx; components/studio/CastingBoard.tsx | doc only
W4.15-06 | Phone-width pass of the casting board by eye | DEVICE-ONLY | Owner to look at desktop and phone | S | n | components/studio/CastingBoard.tsx | doc only

Counts for section A (148 rows): NOT STARTED 101; OWNER-BLOCKED 33; HALF-BUILT 7; DEVICE-ONLY 7.

## B. Gaps sections in .cavern-intelligence/bible/*.md ("Known gaps" in 01-10, "Missing for launch" in audit-2026-10-06)

ID | item | state | exact missing piece | size | migration | main files | how confirmed
B-01 | 01-shell: iPhone home-screen app | NOT STARTED | No splash screens, no Add to Home Screen coaching (push part is stale, see S-8) | S-M | n | public manifest | doc only
B-02 | 02-account: password reset emails | OWNER-BLOCKED | Needs a custom SMTP sender (3.15) | S | n | Supabase Auth SMTP | doc only
B-03 | 02-account: leaked-password protection | OWNER-BLOCKED | Owner toggle in Supabase Auth | S | n | Supabase dashboard | doc only
B-04 | 02-account: no Apple or Google sign-in | OWNER-BLOCKED | Apple needed only if an App Store build ships (3.13) | M | n | app/(suite)/auth | doc only
B-05 | 02-account: OAuth callbacks have no e2e | NOT STARTED | Needs a provider in tests | S-M | n | app/(suite)/auth/callback | doc only
B-06 | 03-home: festivals in one jsonb column | NOT STARTED | Deferred; move to a table only if they grow (no action now) | M | y | projects | doc only
B-07 | 03-home: activity feed shows only some kinds (3.5) | OWNER-BLOCKED | Product call | S | n | activity feed | doc only
B-08 | 04-scriptos: co-writing is last-writer-wins | NOT STARTED | CRDT (Yjs) accepted in ADR 0008, not scheduled | L | n | scriptos co-writing | doc only
B-09 | 05-studio: 140-file graph, tabs client-rendered | NOT STARTED | Route segments per tab in the restructure | L | n | components/studio | doc only
B-10 | 06-lounge: voice mesh capped at 8 | NOT STARTED | Retired by owner 2026-11-22 (no work; the SFU is not wanted) | - | n | lib/webrtc/mesh.ts | doc only
B-11 | 06-lounge: DMs and messages not end-to-end encrypted | OWNER-BLOCKED | Privacy decision; stated in the privacy policy | L | y | lounge messages | doc only
B-12 | 07-network: no reviews, references or verified credits | OWNER-BLOCKED | Product call | L | y | network | doc only
B-13 | 07-network: crew, jobs, portfolio, profile pages query tables directly | NOT STARTED | Route through lib/ (3.2) | M | n | app/(suite)/crew, jobs, portfolio, profile | doc only
B-14 | 08-public: API routes covered only by integration tests | NOT STARTED | Add e2e where it matters | S | n | app/api | doc only
B-15 | 09-admin: changing the kind of an unanswered brief question | NOT STARTED | Edit kind when nobody has answered (3.14) | S | n | app/(suite)/admin/brief-questions | doc only
B-16 | 09-admin: reporting from more places | NOT STARTED | Moderation reporting beyond the current places (3.14) | M | n | report flows | doc only
B-17 | 09-admin: audit-log search narrows only the 50 loaded rows | NOT STARTED | Move the search into the query (lib/audit/export.ts has the filters) (3.14) | S | n | app/(suite)/admin/audit-logs | doc only
B-18 | 09-admin: no usage view (storage, egress, Realtime) | NOT STARTED | Dashboard only today | M | n | admin | doc only
B-19 | 10-platform: notifications have no email delivery; auth mail uses default sender | OWNER-BLOCKED | Custom SMTP sender (3.15) | M | n | notifications | doc only
B-20 | 10-platform: no restorable backups on the free plan | OWNER-BLOCKED | Supabase plan decision | - | n | Supabase | doc only
B-21 | 10-platform: Supabase usage over the free plan (grace period) | OWNER-BLOCKED | Owner checks the dashboard (BACKLOG 1) | - | n | Supabase | doc only
B-22 | audit-2026-10-06: mixed branding ("MC", "MISFITS CAVERN", "Enter Cavern", "Welcome back, misfit.") | OWNER-BLOCKED | Brand decision (3.12) | S | n | app copy | doc only

Counts for section B (22 rows): NOT STARTED 12 (B-01, B-05, B-06, B-08, B-09, B-10 retired, B-13, B-14, B-15, B-16, B-17, B-18); OWNER-BLOCKED 10 (B-02, B-03, B-04, B-07, B-11, B-12, B-19, B-20, B-21, B-22).

## C. Orphan code (exported, mounted nowhere) and other code-level findings

ID | item | state | exact missing piece | size | migration | main files | how confirmed
C-01 | CharacterDepthPanel component | HALF-BUILT (orphan) | Exported, rendered nowhere (only its own file mentions it). Wire it into the character cards or delete it; the cards are CharacterCardDetail | S | n | components/characters/CharacterDepthPanel.tsx | code
C-02 | NextSteps component | HALF-BUILT (orphan) | Exported, rendered nowhere (only its own file and .perch index). Mount it or delete it | S | n | components/studio/NextSteps.tsx | code
C-03 | useEditUndo hook | HALF-BUILT (orphan) | Used only by its test. The editor's undo/redo comes from useScriptSync. Delete it or make it the one undo path | S | n | components/editor/useEditUndo.ts | code
C-04 | "as any" casts: 37 occurrences in 20 non-test files | NOT STARTED (quality) | e.g. app/(suite)/projects/page.tsx:164,504; components/ui/Button.tsx:72,160-189 | M | n | app, components, lib | code

Other code checks (no row needed unless noted):
- TODO / FIXME / XXX markers in app, components, lib, e2e: none found.
- "Coming soon" or disabled stub UI: none found.
- test.fixme / it.todo / test.fail: none.
- Unconditional skips: none. Gated skips: 165 e2e specs use test.skip(!stackEnabled) (by design). Other gates: auth-journey (E2E_LIVE_AUTH), login-smoke (test credentials), password-recovery (mail catcher), push (VAPID configured), sound-phone (portrait only), island-onset-clock (near midnight), and coverage.spec.ts which skips outside 04:00-21:00 local time (time-dependent; worth a look).
- Feature flags (lib/flags.ts): two. island_v2 (local and preview on, production admins only) and discord_signin_preview (local and production on, preview off). Both in section A.
- Exported-but-unused census: 2441 exports in app, components and lib (non-test). Only 18 names are referenced by no other non-test file. Of those, 3 are real orphans (C-01 to C-03); the other 15 are used inside their own file (internal helpers such as CraftBadge, cutNoteHref, FormatJourney, ViewToggle, poseOf). Every lib/ export is used by non-test code.

## D. Stale text (the docs say open, the code shows built) - fix the docs, not the code

S-1 | backlog-detail 4.1 says "Left: a cancel button" for uploads | built: lib/island/uploads.ts:67 cancelUploads, the island's Cancel
S-2 | backlog-detail 4.1 says "Left: previous track" | built: lib/os/SpotifyContext.tsx:261 prevTrack; lib/island/musicActivity.ts:38 Previous
S-3 | backlog-detail 4.11 lists "location mood boards (4.5)" as to add | built: lib/studio/boards.ts:4 BOARD_TEMPLATES includes 'location'
S-4 | wishlist-ranking section 1 says the island has no layer that holds it while something runs | built: lib/island/activityStore.ts, activity kinds, useCallActivity, useMusicActivity, useSyncActivity
S-5 | wishlist-ranking section 3 lists filters and renamed-character detection as left of compare slice 1 | built per backlog 4.12 (lib/scriptos/compare.ts); only the imported-script side is open
S-6 | wishlist-ranking section 6 lists palette, annotation, search, slideshow and PDF as to do | built per backlog 4.5 (2026-11-05, 11-22, 11-27); pins in print still open (W4.5-07)
S-7 | wishlist-ranking section 7 quick wins (Go to, next/previous scene, Alt arrows) | built per backlog 4.7 (2026-10-27); command history still open (W4.7-07)
S-8 | bible 01-shell: iPhone app "lacks ... push" | Web Push is live in production per STATE.md; iOS-specific check is the DEVICE-ONLY part
S-9 | bible 06-lounge: "beyond that it needs an SFU (3.24)" | owner retired 3.24 on 2026-11-22
S-10 | bible audit-2026-11-07 "What to do" steps 3 and 6 | no "false &&" dead block left in app, components or lib; DoodView calls dayOutOfDays

## E. What I did not read or verify
- Did not run tests, typecheck, lint, build or the app; no browser or device checks.
- Did not open the bodies of most backlog-detail section 3 items (only the section 4 text and the bible gap blocks).
- Did not read the supabase migrations (only greps); migration yes/no comes from the doc text plus the grep results.
- Did not read e2e spec bodies; only checked skip gates and spec names.
- Did not read .cavern-intelligence/sessions/ notes, plans/ files, or the rest of the bible (06, 07, 09 non-gap sections, inventory.md, screens/).
- Did not read the bodies of several files named in rows; those rows say "doc only" (e.g. undo.ts beyond its redo grep, musicActivity album art, uploads retry, board pins in print, schedule versions UI, activity feed).
- Did not check the mc-e2efix working tree; all reads are from origin/main (b812e57a).
- Did not read audit-2026-10-06 beyond the "Missing for launch" block, nor audit-2026-11-07 beyond its "What to do" list.

## Counts
- Section A (wishlist 4.1-4.15, 148 rows): NOT STARTED 101; OWNER-BLOCKED 33; HALF-BUILT 7; DEVICE-ONLY 7.
- Section B (bible gaps, 22 rows): NOT STARTED 12 (B-10 is retired); OWNER-BLOCKED 10.
- Section C (orphans and code findings, 4 rows): HALF-BUILT (orphan) 3; NOT STARTED (quality) 1.
- Section D (stale text): 10 items, not counted as unfinished.
- Total unfinished rows: 174 (A 148 + B 22 + C 4).
