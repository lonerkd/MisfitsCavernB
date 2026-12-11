# Inventory (generated)

> Built by `npm run bible` from the code — don't edit by hand. What each part is *for* is in the chapters (see [README](README.md)).

**58 pages · 9 API routes · 131 tables · 95 database functions · 194 e2e specs**

## Routes

| Route | Access | File (lines) | Built from | e2e |
|---|---|---|---|---|
| `/b/[token]` | open (page checks) | `app/(public)/b/[token]/page.tsx` (131) | 82 files · components: boards, brand, ui · lib: auth, brief, film, formats, island, offline, os, projects, push, scriptos, studio, supabase, types, ui, util, validation, writing | board-slideshow |
| `/p/[token]` | open (page checks) | `app/(public)/p/[token]/page.tsx` (49) | 77 files · components: brand, ui · lib: auth, brief, formats, hooks, moderation, notifications, offline, os, portfolio, projects, push, scriptos, studio, supabase, types, util, validation, writing | accessibility, portfolio-page, share-pages, split |
| `/portfolios` | open (page checks) | `app/(public)/portfolios/page.tsx` (131) | 10 files · components: ui · lib: portfolio, supabase | portfolio-page |
| `/privacy` | open (page checks) | `app/(public)/privacy/page.tsx` (138) | 3 files · components: legal · lib: legal | legal |
| `/review/[token]` | open (page checks) | `app/(public)/review/[token]/page.tsx` (40) | 10 files · components: — · lib: ad, offline, review, supabase | review-audiences |
| `/s/[token]` | open (page checks) | `app/(public)/s/[token]/page.tsx` (175) | 17 files · components: — · lib: formats, scriptos, supabase | **none** |
| `/shared/[token]` | open (page checks) | `app/(public)/shared/[token]/page.tsx` (211) | 82 files · components: brand, ui · lib: auth, brief, credits, film, formats, island, notifications, offline, os, projects, push, scriptos, studio, supabase, types, ui, util, validation, writing | accessibility, credit-request, credits, keyboard-audit, portfolio-page |
| `/sign/[token]` | public | `app/(public)/sign/[token]/page.tsx` (37) | 8 files · components: — · lib: offline, supabase | **none** |
| `/terms` | open (page checks) | `app/(public)/terms/page.tsx` (116) | 3 files · components: legal · lib: legal | legal |
| `/u/[handle]` | open (page checks) | `app/(public)/u/[handle]/page.tsx` (132) | 14 files · components: portfolio, ui · lib: credits, portfolio, print, supabase, util | portfolio-page, task-mention-person |
| `/admin/analytics` | admin | `app/(suite)/admin/analytics/page.tsx` (243) | 62 files · components: brand, ui · lib: auth, brief, formats, hooks, offline, os, projects, push, scriptos, studio, supabase, types, util, validation, writing | accessibility, admin-actions, admin-support-analytics, admin-sweep |
| `/admin/audit-logs` | admin | `app/(suite)/admin/audit-logs/page.tsx` (434) | 63 files · components: brand, ui · lib: audit, auth, brief, formats, hooks, offline, os, projects, push, scriptos, studio, supabase, types, util, validation, writing | accessibility, admin-actions, admin-sweep, suspend-user |
| `/admin/brief-questions` | admin | `app/(suite)/admin/brief-questions/page.tsx` (161) | 67 files · components: admin, brand, ui · lib: auth, brief, formats, hooks, offline, os, projects, push, scriptos, studio, supabase, types, util, validation, writing | admin-actions, admin-sweep |
| `/admin/channel-presets` | admin | `app/(suite)/admin/channel-presets/page.tsx` (110) | 64 files · components: brand, ui · lib: auth, brief, formats, hooks, lounge, offline, os, projects, push, scriptos, studio, supabase, types, util, validation, writing | accessibility, admin-actions, admin-channel-presets, admin-sweep |
| `/admin/crafts` | admin | `app/(suite)/admin/crafts/page.tsx` (103) | 66 files · components: brand, ui · lib: auth, brief, crafts, formats, hooks, offline, os, projects, push, scriptos, studio, supabase, types, util, validation, writing | accessibility, admin-actions, admin-crafts, admin-sweep |
| `/admin/errors` | admin | `app/(suite)/admin/errors/page.tsx` (133) | 63 files · components: brand, ui · lib: auth, brief, errors, formats, hooks, offline, os, projects, push, scriptos, studio, supabase, types, util, validation, writing | admin-actions, admin-sweep, errors |
| `/admin/formats` | admin | `app/(suite)/admin/formats/page.tsx` (170) | 67 files · components: brand, formats, ui · lib: auth, brief, formats, hooks, offline, os, projects, push, scriptos, studio, supabase, types, util, validation, writing | accessibility, admin-actions, admin-formats, admin-sweep |
| `/admin/hub` | admin | `app/(suite)/admin/hub/page.tsx` (182) | 67 files · components: brand, hub, ui · lib: auth, brief, formats, hooks, hub, offline, os, projects, push, scriptos, studio, supabase, types, util, validation, writing | admin-actions, admin-sweep |
| `/admin` | admin | `app/(suite)/admin/page.tsx` (357) | 67 files · components: brand, ui · lib: auth, brief, formats, hooks, hub, moderation, offline, os, projects, push, scriptos, studio, supabase, types, util, validation, writing | accessibility, admin-actions, admin-support-analytics, admin-sweep, keyboard-audit |
| `/admin/path` | admin | `app/(suite)/admin/path/page.tsx` (97) | 73 files · components: admin, brand, ui · lib: auth, brief, formats, guides, hooks, offline, os, projects, push, roles, scriptos, studio, supabase, types, util, validation, writing | admin-path |
| `/admin/reports` | admin | `app/(suite)/admin/reports/page.tsx` (195) | 64 files · components: brand, ui · lib: auth, brief, formats, hooks, moderation, offline, os, projects, push, scriptos, studio, supabase, types, util, validation, writing | accessibility, admin-actions, admin-sweep, hide-message, reports |
| `/admin/support` | admin | `app/(suite)/admin/support/page.tsx` (93) | 63 files · components: brand, hub, ui · lib: auth, brief, formats, hooks, hub, offline, os, projects, push, scriptos, studio, supabase, types, util, validation, writing | admin-actions, admin-support-analytics, admin-sweep |
| `/admin/users` | admin | `app/(suite)/admin/users/page.tsx` (282) | 60 files · components: brand, ui · lib: auth, brief, formats, offline, os, projects, push, scriptos, studio, supabase, types, util, validation, writing | accessibility, admin-actions, admin-sweep, suspend-user |
| `/auth/callback` | public | `app/(suite)/auth/callback/page.tsx` (81) | 64 files · components: brand, ui · lib: auth, brief, formats, notifications, offline, os, projects, push, scriptos, studio, supabase, types, util, validation, writing | **none** |
| `/auth` | public | `app/(suite)/auth/page.tsx` (509) | 76 files · components: Flag, brand, ui · lib: account, auth, brief, flags, formats, hooks, logging, notifications, offline, os, projects, push, scriptos, studio, supabase, types, ui, util, validation, writing | accessibility, auth-journey, auth-validation, casting-tape-requests, community-page, install, island, keyboard-audit, legal, login-smoke, password-recovery, route-smoke, split, suspend-user, theme-default |
| `/auth/reset` | public | `app/(suite)/auth/reset/page.tsx` (154) | 14 files · components: ui · lib: account, auth, logging, offline, supabase, ui, util | password-recovery |
| `/auth/spotify-callback` | public | `app/(suite)/auth/spotify-callback/page.tsx` (77) | 66 files · components: brand, ui · lib: auth, brief, errors, formats, hooks, offline, os, projects, push, scriptos, spotify, studio, supabase, types, util, validation, writing | **none** |
| `/call/[id]` | signed in | `app/(suite)/call/[id]/page.tsx` (336) | 94 files · components: brand, ui · lib: auth, brief, film, formats, island, offline, os, print, projects, push, scriptos, studio, supabase, types, util, validation, writing | call-sheet-safety, call-sheets, push |
| `/call` | signed in | `app/(suite)/call/page.tsx` (88) | 83 files · components: brand, ui · lib: auth, brief, film, formats, island, offline, os, projects, push, scriptos, studio, supabase, today, types, util, validation, writing | performer-calls |
| `/cast/[token]` | signed in | `app/(suite)/cast/[token]/page.tsx` (102) | 74 files · components: brand, ui · lib: auth, brief, film, formats, island, offline, os, projects, push, scriptos, studio, supabase, types, util, validation, writing | **none** |
| `/cast` | signed in | `app/(suite)/cast/page.tsx` (69) | 75 files · components: brand, ui · lib: auth, brief, film, formats, island, offline, os, projects, push, scriptos, studio, supabase, types, util, validation, writing | casting-tape-requests |
| `/cavern` | signed in | `app/(suite)/cavern/page.tsx` (22) | 2 files · components: — · lib: cavern | **none** |
| `/community` | signed in | `app/(suite)/community/page.tsx` (13) | 1 files · components: — · lib: — | admin-actions, auth-journey, community-page, community-personas, community-phone, crew-invitations, director-day, editor-offline-merge, global-chords, home-music, home-routing, install, island-compact-dock, island-projects-keys, island-recording, island, layout, looks-day, mobile, script-formats, shortcut-search, today-owner |
| `/crew/[id]` | signed in | `app/(suite)/crew/[id]/page.tsx` (370) | 78 files · components: brand, ui · lib: auth, brief, credits, formats, hooks, moderation, notifications, offline, os, portfolio, projects, push, scriptos, studio, supabase, types, util, validation, writing | accessibility, credits, portfolio-page, suspend-user |
| `/crew` | signed in | `app/(suite)/crew/page.tsx` (285) | 77 files · components: brand, crafts, ui · lib: auth, brief, crafts, formats, hooks, island, notifications, offline, os, projects, push, scriptos, studio, supabase, types, util, validation, writing | accessibility, auth-journey, keyboard-audit, layout, mobile, page-errors, route-smoke, your-data |
| `/editor` | signed in | `app/(suite)/editor/page.tsx` (1386) | 309 files · components: ad, audio, brand, breakdown, characters, editor, notes, phone, story, studio, ui · lib: ad, audio, auth, breakdown, brief, characters, errors, film, formats, guides, hooks, integrations, island, moderation, notes, notifications, offline, os, pocket, print, projects, push, scriptos, split, spotify, storage, story, studio, supabase, themes, types, ui, util, validation, writing | accessibility, auth-journey, beat-to-script, breakdown-noticed, breakdown, character-insights, character-rename, compare-versions, cut-notes, doubt-override, editor-caret-after-edit, editor-cowriting, editor-find-cast, editor-gutter, editor-highland-import, editor-keyboard-reorder, editor-multicursor, editor-offline-merge, editor-project-script, editor-safety-net, editor-script-picker, editor-snippets, editor-undo, emphasis, fdx-export, format-publish, global-chords, island-activity, keep-offline, keyboard-audit, layout, margin-note-card, margin-note-undo, mobile, notes, onboarding, page-errors, phases, phone-core-surfaces, phone-editor, phone-sheet, previous-draft, production-from-script, production-tools-open, reading-corrections, route-smoke, scene-numbers-lock, script-branches, script-knowledge, script-share, sound-phone, split, story-interview, studio-journey, suite-priors, table-read, writing-loop |
| `/hub/[id]` | signed in | `app/(suite)/hub/[id]/page.tsx` (68) | 69 files · components: brand, hub, ui · lib: auth, brief, formats, hooks, hub, offline, os, projects, push, scriptos, studio, supabase, types, util, validation, writing | admin-support-analytics |
| `/hub/help/[id]` | signed in | `app/(suite)/hub/help/[id]/page.tsx` (44) | 63 files · components: brand, hub, ui · lib: auth, brief, formats, hooks, hub, offline, os, projects, push, scriptos, studio, supabase, types, util, validation, writing | admin-support-analytics |
| `/hub/help` | signed in | `app/(suite)/hub/help/page.tsx` (86) | 62 files · components: brand, ui · lib: auth, brief, formats, hooks, hub, offline, os, projects, push, scriptos, studio, supabase, types, util, validation, writing | admin-support-analytics |
| `/hub` | signed in | `app/(suite)/hub/page.tsx` (13) | 1 files · components: — · lib: — | auth-journey, community-page, home-routing, phone-core-surfaces |
| `/jobs/[id]` | signed in | `app/(suite)/jobs/[id]/page.tsx` (560) | 66 files · components: brand, ui · lib: auth, brief, formats, hooks, moderation, notifications, offline, os, projects, push, scriptos, studio, supabase, types, util, validation, writing | accessibility, hiring, keyboard-audit, reports |
| `/jobs` | signed in | `app/(suite)/jobs/page.tsx` (230) | 94 files · components: brand, crafts, jobs, ui · lib: auth, brief, crafts, formats, hooks, island, jobs, moderation, notifications, offline, os, projects, push, scriptos, studio, supabase, types, ui, util, validation, writing | accessibility, auth-journey, brief, hiring, keyboard-audit, layout, mobile, onboarding, page-errors, reports, route-smoke |
| `/lounge` | signed in | `app/(suite)/lounge/page.tsx` (143) | 155 files · components: brand, brief, hub, lounge, progress, ui · lib: auth, brief, film, formats, guides, hooks, hub, island, lounge, moderation, notifications, offline, os, pocket, projects, push, roles, scriptos, split, studio, supabase, themes, types, ui, util, validation, webrtc, writing | accessibility, announcements, auth-journey, brief, community-personas, community, hide-message, island-back-popovers, island-call, island, keyboard-audit, layout, lounge, mobile, page-errors, phone-core-surfaces, phone-keyboard, route-smoke, voice-full-room, voice-two-people |
| `/m/[id]` (api) | open (page checks) | `app/(suite)/m/[id]/route.ts` (28) | 3 files · components: — · lib: supabase | share-pages |
| `/` | public | `app/(suite)/page.tsx` (118) | 198 files · components: Flag, brand, community, home, landing, mobile, roles, shell, ui · lib: auth, brain, brand, breakdown, brief, crafts, film, flags, formats, guides, home, hooks, hub, island, notifications, offline, os, pocket, portfolio, projects, push, pwa, roles, scriptos, spotify, studio, supabase, themes, today, types, ui, util, validation, writing | accessibility, account-deletion, board-slideshow, brain-why, errors, home-page-crash, home-routing, island, keyboard-audit, legal, page-errors, real-data, route-smoke |
| `/portfolio/manage` | signed in | `app/(suite)/portfolio/manage/page.tsx` (318) | 81 files · components: brand, portfolio, ui · lib: auth, brief, formats, moderation, offline, os, portfolio, projects, push, scriptos, studio, supabase, types, ui, util, validation, writing | accessibility, portfolio-page |
| `/portfolio` | signed in | `app/(suite)/portfolio/page.tsx` (488) | 75 files · components: brand, portfolio, ui · lib: auth, brief, formats, island, offline, os, portfolio, projects, push, scriptos, studio, supabase, types, ui, util, validation, writing | accessibility, auth-journey, keyboard-audit, page-errors, portfolio-page, route-smoke |
| `/profile` | signed in | `app/(suite)/profile/page.tsx` (372) | 89 files · components: availability, brand, crafts, ui · lib: auth, availability, brief, crafts, film, formats, hooks, island, notifications, offline, os, projects, push, scriptos, studio, supabase, types, util, validation, writing | accessibility, auth-journey, availability, keyboard-audit, page-errors, your-data |
| `/projects/[id]` | signed in | `app/(suite)/projects/[id]/page.tsx` (409) | 208 files · components: brand, brief, crafts, film, formats, guides, progress, projects, roles, studio, ui · lib: auth, brain, breakdown, brief, crafts, film, formats, guides, hooks, island, lounge, notifications, offline, os, pocket, projects, push, review, roles, scriptos, split, studio, supabase, themes, types, ui, util, validation, writing | accessibility, admin-path, announcements, brief, budget-lines, finishing-path, free-project, guides, island-back-popovers, journey-idea-to-delivery, keep-offline, keyboard-audit, layout, mobile, page-errors, phases, phone-core-surfaces, project-manager, split, table-read, task-card, task-edit, task-mention-person, themes, view-as-role, view-as |
| `/projects/[id]/pitch` | signed in | `app/(suite)/projects/[id]/pitch/page.tsx` (632) | 84 files · components: brand, ui · lib: auth, brief, film, formats, island, notifications, offline, os, portfolio, projects, push, scriptos, studio, supabase, types, util, validation, writing | accessibility, project-manager |
| `/projects/[id]/world` | signed in | `app/(suite)/projects/[id]/world/page.tsx` (17) | 16 files · components: ui, world · lib: offline, print, supabase, util, world | **none** |
| `/projects` | signed in | `app/(suite)/projects/page.tsx` (696) | 91 files · components: brand, formats, ui · lib: auth, brief, formats, hooks, island, lounge, offline, onboarding, os, projects, push, scriptos, studio, supabase, types, ui, util, validation, writing | accessibility, auth-journey, free-project, island-back-popovers, island-one-popover, island, keyboard-audit, layout, login-smoke, mobile, notes-studio, onboarding, page-errors, phone-core-surfaces, phone-sheet, projects-keyboard-phase, route-smoke, search, themes |
| `/settings` | signed in | `app/(suite)/settings/page.tsx` (487) | 110 files · components: Flag, brand, guides, settings, ui · lib: account, auth, brief, film, flags, formats, guides, hooks, island, notifications, offline, os, pocket, projects, push, scriptos, studio, supabase, themes, types, ui, util, validation, writing | accessibility, account-deletion, admin-actions, auth-journey, island, keyboard-audit, mobile, page-errors, phases, phone-core-surfaces, phone-keyboard, quiet-hours, route-smoke, themes, your-data |
| `/showcase` | open (page checks) | `app/(suite)/showcase/page.tsx` (108) | 12 files · components: ui · lib: offline, showcase, studio, supabase, ui | accessibility, keyboard-audit, route-smoke |
| `/soundtrack` | signed in | `app/(suite)/soundtrack/page.tsx` (304) | 125 files · components: audio, brand, phone, studio, ui · lib: audio, auth, brief, cavern, errors, film, formats, island, offline, os, projects, push, scriptos, spotify, studio, supabase, types, util, validation, writing | accessibility, auth-journey, keyboard-audit, page-errors, sound-phone, spotify-connect |
| `/split` | signed in | `app/(suite)/split/page.tsx` (304) | 6 files · components: ui · lib: hooks, split | global-chords, page-errors, split |
| `/studio` | signed in | `app/(suite)/studio/page.tsx` (325) | 475 files · components: ad, boards, brand, breakdown, brief, characters, crafts, editor, film, formats, notes, progress, projects, roles, studio, ui, world · lib: ad, auth, availability, brain, breakdown, brief, casting, characters, crafts, film, formats, guides, hooks, hub, integrations, island, lounge, media, moderation, notes, notifications, offline, os, pocket, print, projects, push, references, review, roles, scriptos, split, storage, studio, supabase, themes, types, ui, util, validation, world, writing | accessibility, ad-export, approve-and-lock, ask-in-place, auth-journey, availability, beat-to-script, board-pins-access, board-share, board-slideshow, breakdown-categories-phone, breakdown-cost, breakdown-doubt, breakdown, budget-excel, budget-fringes, budget-lines, budget-template, call-sheet-safety, call-sheets, cash-flow, casting-by-character, casting-candidates, casting-photos-audition, casting-tape-requests, change-impact, character-cards, character-insights, character-look-undo, continuity, coverage, credit-request, crew-craft, crew-records, cut-notes, daylight, document-card, documents, doubt-override, editor-caret-after-edit, editor-cowriting, editor-find-cast, editor-gutter, editor-keyboard-reorder, editor-offline-merge, editor-package, editor-project-script, editor-safety-net, editor-script-picker, editor-undo, finishing-path, free-project, grant-request, hiring, island-activity, island-back-popovers, island-onset-clock, island-upload, journey-idea-to-delivery, keyboard-audit, layout, location-rename, locations, margin-note-card, mobile, money, mood-boards, notes-overview, notes-studio, notes, on-set, onset-day-path, onset-offline, onset-phone, page-errors, performer-calls, phase-lock, phases, phone-core-surfaces, phone-dialogs, previous-draft, production-from-script, production-tools-open, project-manager, readiness-day-date, readiness, reading-corrections, real-data, records-links, review-draft-undo, role-scoped-money, route-smoke, scene-cost, scene-numbers-held, schedule-versions, script-formats, script-knowledge, script-supervisor, search, shot-designer, split, story-interview, storyboard-marks, stripboard-move-day, studio-find-presence, studio-ia, studio-journey, studio-undo-media, studio-undo, suite-priors, tool-find-presence, transcripts, view-as-role, world-locations, your-workflow |
| `/today` | signed in | `app/(suite)/today/page.tsx` (12) | 1 files · components: — · lib: — | community-page, home-routing, island-onset-clock, phone-core-surfaces |
| `/welcome` | signed in | `app/(suite)/welcome/page.tsx` (250) | 95 files · components: brand, brief, crafts, formats, guides, progress, ui · lib: auth, brief, crafts, formats, guides, hooks, lounge, notifications, offline, onboarding, os, pocket, projects, push, scriptos, split, studio, supabase, themes, types, util, validation, writing | accessibility, auth-journey, keyboard-audit, onboarding |
| `/api/calendar/[token]` (api) | public | `app/api/calendar/[token]/route.ts` (21) | 2 files · components: — · lib: calendar | **none** |
| `/api/discord/notify` (api) | public | `app/api/discord/notify/route.ts` (91) | 5 files · components: — · lib: supabase, util, validation | **none** |
| `/api/discord/test` (api) | public | `app/api/discord/test/route.ts` (65) | 3 files · components: — · lib: util, validation | **none** |
| `/api/links` (api) | open (page checks) | `app/api/links/route.ts` (53) | 4 files · components: — · lib: integrations, studio, util | **none** |
| `/api/push/dispatch` (api) | open (page checks) | `app/api/push/dispatch/route.ts` (56) | 7 files · components: — · lib: notifications, push, validation | push |
| `/api/references/films` (api) | open (page checks) | `app/api/references/films/route.ts` (41) | 4 files · components: — · lib: references, util, validation | **none** |
| `/api/references/search` (api) | open (page checks) | `app/api/references/search/route.ts` (61) | 3 files · components: — · lib: util, validation | **none** |
| `/api/time` (api) | open (page checks) | `app/api/time/route.ts` (10) | 1 files · components: — · lib: — | **none** |

## What each route touches

### `/b/[token]`

- **Tables:** `activity_feed`, `audit_logs`, `breakdown_categories`, `breakdown_elements`, `budget_items`, `call_sheet_acks`, `call_sheet_calls`, `call_sheets`, `campaigns`, `casting_candidates`, `character_castings`, `character_media`, `characters`, `crafts`, `expenses`, `media`, `mood_board_items`, `mood_board_pins`, `mood_board_shares`, `mood_boards`, `post_cuts`, `post_items`, `post_notes`, `post_paths`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `project_documents`, `project_locations`, `projects`, `push_subscriptions`, `reading_corrections`, `reading_line_overrides`, `scene_characters`, `scene_media`, `scene_state_elements`, `scene_states`, `scenes`, `script_annotations`, `script_characters`, `set_log`, `shoot_days`, `shots`, `signing_requests`, `timeline_items`, `timesheets`, `transcript_lines`, `vendors`
- **Functions:** `ack_call_sheet`, `get_my_account`, `get_portfolio_page`, `get_shared_board`, `get_shared_lookbook`, `get_shared_portfolio`, `issue_call_sheet`, `list_public_portfolios`, `move_shoot_day`, `project_context`, `project_progress`, `project_state`, `reading_memory_for_user`, `set_paper_edit`, `sync_script_scenes`
- **Storage:** `project-media`
- **Realtime:** `project`, `projects:list`

### `/p/[token]`

- **Tables:** `activity_feed`, `audit_logs`, `budget_items`, `campaigns`, `crafts`, `jobs`, `media`, `notifications`, `portfolio_blocks`, `portfolio_laurels`, `portfolio_media`, `portfolio_projects`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `projects`, `push_subscriptions`, `reports`, `scenes`, `scripts`, `timeline_items`
- **Functions:** `admin_close_job`, `admin_reported_item`, `admin_reported_message`, `admin_set_suspended`, `get_my_account`, `get_my_portfolio_page`, `get_portfolio_page`, `get_recent_work`, `get_shared_portfolio`, `list_public_portfolios`, `project_context`, `project_progress`, `project_state`
- **Realtime:** `project`, `projects:list`

### `/portfolios`

- **Tables:** `crafts`
- **Functions:** `get_portfolio_page`, `get_shared_portfolio`, `list_public_portfolios`

### `/privacy`

- **Tables:** —

### `/review/[token]`

- **Tables:** `crafts`, `item_versions`, `review_comments`, `review_links`
- **Functions:** `add_review_comment`, `decide_review`, `get_portfolio_page`, `get_review`, `get_shared_portfolio`, `list_public_portfolios`, `restore_draft_version`

### `/s/[token]`

- **Tables:** `crafts`
- **Functions:** `get_portfolio_page`, `get_shared_portfolio`, `get_shared_script`, `list_public_portfolios`

### `/shared/[token]`

- **Tables:** `activity_feed`, `audit_logs`, `breakdown_categories`, `breakdown_elements`, `budget_items`, `call_sheet_acks`, `call_sheet_calls`, `call_sheets`, `campaigns`, `casting_candidates`, `character_castings`, `character_media`, `characters`, `crafts`, `credit_requests`, `expenses`, `media`, `mood_board_items`, `mood_board_pins`, `mood_board_shares`, `mood_boards`, `notifications`, `post_cuts`, `post_items`, `post_notes`, `post_paths`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `project_documents`, `project_locations`, `projects`, `push_subscriptions`, `reading_corrections`, `reading_line_overrides`, `scene_characters`, `scene_media`, `scene_state_elements`, `scene_states`, `scenes`, `script_annotations`, `script_characters`, `set_log`, `shoot_days`, `shots`, `signing_requests`, `timeline_items`, `timesheets`, `transcript_lines`, `vendors`
- **Functions:** `ack_call_sheet`, `get_my_account`, `get_portfolio_page`, `get_press_kit`, `get_shared_board`, `get_shared_lookbook`, `get_shared_portfolio`, `get_shared_project`, `get_shared_project_id`, `issue_call_sheet`, `list_public_portfolios`, `move_shoot_day`, `project_context`, `project_progress`, `project_state`, `reading_memory_for_user`, `set_paper_edit`, `sync_script_scenes`
- **Realtime:** `project`, `projects:list`

### `/sign/[token]`

- **Tables:** `crafts`, `project_documents`, `signing_requests`
- **Functions:** `decline_signing`, `get_portfolio_page`, `get_shared_portfolio`, `get_signing`, `list_public_portfolios`, `sign_document`, `void_signing`

### `/terms`

- **Tables:** —

### `/u/[handle]`

- **Tables:** `crafts`
- **Functions:** `get_portfolio_page`, `get_shared_portfolio`, `list_public_portfolios`

### `/admin/analytics`

- **Tables:** `audit_logs`, `budget_items`, `campaigns`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `projects`, `push_subscriptions`, `timeline_items`
- **Functions:** `admin_platform_analytics`, `get_my_account`, `get_platform_stats`, `project_context`, `project_progress`, `project_state`
- **Realtime:** `project`, `projects:list`

### `/admin/audit-logs`

- **Tables:** `audit_logs`, `budget_items`, `campaigns`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `projects`, `push_subscriptions`, `timeline_items`
- **Functions:** `get_my_account`, `project_context`, `project_progress`, `project_state`
- **Realtime:** `project`, `projects:list`

### `/admin/brief-questions`

- **Tables:** `audit_logs`, `brief_questions`, `budget_items`, `campaigns`, `channel_presets`, `crafts`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `project_formats`, `projects`, `push_subscriptions`, `scenes`, `scripts`, `timeline_items`
- **Functions:** `admin_count_brief_answers`, `admin_move_brief_question`, `admin_remove_brief_option`, `admin_remove_brief_question`, `get_my_account`, `project_context`, `project_progress`, `project_state`
- **Realtime:** `project`, `projects:list`

### `/admin/channel-presets`

- **Tables:** `audit_logs`, `budget_items`, `campaigns`, `channel_presets`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `projects`, `push_subscriptions`, `timeline_items`
- **Functions:** `get_my_account`, `project_context`, `project_progress`, `project_state`
- **Realtime:** `project`, `projects:list`

### `/admin/crafts`

- **Tables:** `audit_logs`, `budget_items`, `campaigns`, `crafts`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `projects`, `push_subscriptions`, `timeline_items`
- **Functions:** `get_my_account`, `project_context`, `project_progress`, `project_state`
- **Realtime:** `project`, `projects:list`

### `/admin/errors`

- **Tables:** `audit_logs`, `budget_items`, `campaigns`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `projects`, `push_subscriptions`, `timeline_items`
- **Functions:** `get_my_account`, `project_context`, `project_progress`, `project_state`
- **Realtime:** `project`, `projects:list`

### `/admin/formats`

- **Tables:** `audit_logs`, `budget_items`, `campaigns`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `project_formats`, `projects`, `push_subscriptions`, `timeline_items`
- **Functions:** `get_my_account`, `project_context`, `project_progress`, `project_state`
- **Realtime:** `project`, `projects:list`

### `/admin/hub`

- **Tables:** `audit_logs`, `budget_items`, `campaigns`, `hub_incident_updates`, `hub_posts`, `hub_reads`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `projects`, `push_subscriptions`, `timeline_items`
- **Functions:** `admin_case_study_projects`, `get_my_account`, `hub_case_study_project`, `project_context`, `project_progress`, `project_state`
- **Realtime:** `project`, `projects:list`

### `/admin`

- **Tables:** `audit_logs`, `budget_items`, `campaigns`, `hub_posts`, `hub_reads`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `projects`, `push_subscriptions`, `reports`, `support_case_messages`, `support_cases`, `timeline_items`
- **Functions:** `admin_close_job`, `admin_list_users`, `admin_reported_item`, `admin_reported_message`, `admin_set_suspended`, `get_my_account`, `get_platform_stats`, `project_context`, `project_progress`, `project_state`
- **Realtime:** `project`, `projects:list`

### `/admin/path`

- **Tables:** `activity_feed`, `audit_logs`, `budget_items`, `campaigns`, `capabilities`, `craft_capabilities`, `crew_capability_overrides`, `path_rules`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `project_crew_crafts`, `projects`, `push_subscriptions`, `timeline_items`
- **Functions:** `get_my_account`, `my_capabilities`, `project_context`, `project_progress`, `project_state`, `request_capability`
- **Realtime:** `project`, `projects:list`

### `/admin/reports`

- **Tables:** `audit_logs`, `budget_items`, `campaigns`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `projects`, `push_subscriptions`, `reports`, `timeline_items`
- **Functions:** `admin_close_job`, `admin_reported_item`, `admin_reported_message`, `admin_set_suspended`, `get_my_account`, `project_context`, `project_progress`, `project_state`
- **Realtime:** `project`, `projects:list`

### `/admin/support`

- **Tables:** `audit_logs`, `budget_items`, `campaigns`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `projects`, `push_subscriptions`, `support_case_messages`, `support_cases`, `timeline_items`
- **Functions:** `get_my_account`, `project_context`, `project_progress`, `project_state`
- **Realtime:** `project`, `projects:list`

### `/admin/users`

- **Tables:** `audit_logs`, `budget_items`, `campaigns`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `projects`, `push_subscriptions`, `timeline_items`
- **Functions:** `admin_list_users`, `admin_set_suspended`, `get_my_account`, `project_context`, `project_progress`, `project_state`, `set_user_admin`
- **Realtime:** `project`, `projects:list`

### `/auth/callback`

- **Tables:** `activity_feed`, `audit_logs`, `budget_items`, `campaigns`, `jobs`, `notifications`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `projects`, `push_subscriptions`, `scripts`, `timeline_items`
- **Functions:** `get_my_account`, `project_context`, `project_progress`, `project_state`
- **Realtime:** `project`, `projects:list`

### `/auth`

- **Tables:** `activity_feed`, `audit_logs`, `budget_items`, `campaigns`, `jobs`, `notifications`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `projects`, `push_subscriptions`, `scripts`, `timeline_items`
- **Functions:** `get_my_account`, `log_password_breach`, `project_context`, `project_progress`, `project_state`
- **Realtime:** `project`, `projects:list`

### `/auth/reset`

- **Tables:** —
- **Functions:** `log_password_breach`

### `/auth/spotify-callback`

- **Tables:** `audit_logs`, `budget_items`, `campaigns`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `projects`, `push_subscriptions`, `spotify_connections`, `timeline_items`
- **Functions:** `get_my_account`, `project_context`, `project_progress`, `project_state`, `report_client_error`
- **Realtime:** `project`, `projects:list`

### `/call/[id]`

- **Tables:** `activity_feed`, `audit_logs`, `breakdown_categories`, `breakdown_elements`, `brief_questions`, `budget_items`, `call_sheet_acks`, `call_sheet_calls`, `call_sheets`, `campaigns`, `casting_candidates`, `channel_presets`, `character_castings`, `character_media`, `characters`, `expenses`, `media`, `mood_board_items`, `mood_board_pins`, `mood_board_shares`, `mood_boards`, `post_cuts`, `post_items`, `post_notes`, `post_paths`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `project_documents`, `project_formats`, `project_locations`, `projects`, `push_subscriptions`, `reading_corrections`, `reading_line_overrides`, `scene_characters`, `scene_media`, `scene_state_elements`, `scene_states`, `scenes`, `script_annotations`, `script_characters`, `script_revisions`, `scripts`, `set_log`, `shoot_days`, `shots`, `signing_requests`, `timeline_items`, `timesheets`, `transcript_lines`, `vendors`
- **Functions:** `ack_call_sheet`, `get_my_account`, `get_shared_board`, `get_shared_lookbook`, `issue_call_sheet`, `move_shoot_day`, `project_context`, `project_progress`, `project_state`, `reading_memory_for_user`, `set_paper_edit`, `sync_script_scenes`
- **Realtime:** `live`, `project`, `projects:list`

### `/call`

- **Tables:** `activity_feed`, `audit_logs`, `breakdown_categories`, `breakdown_elements`, `budget_items`, `call_sheet_acks`, `call_sheet_calls`, `call_sheets`, `campaigns`, `casting_candidates`, `character_castings`, `character_media`, `characters`, `expenses`, `media`, `mood_board_items`, `mood_board_pins`, `mood_board_shares`, `mood_boards`, `post_cuts`, `post_items`, `post_notes`, `post_paths`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `project_documents`, `project_locations`, `projects`, `push_subscriptions`, `reading_corrections`, `reading_line_overrides`, `scene_characters`, `scene_media`, `scene_state_elements`, `scene_states`, `scenes`, `script_annotations`, `script_characters`, `scripts`, `set_log`, `shoot_days`, `shots`, `signing_requests`, `timeline_items`, `timesheets`, `transcript_lines`, `vendors`
- **Functions:** `ack_call_sheet`, `get_my_account`, `get_shared_board`, `get_shared_lookbook`, `issue_call_sheet`, `move_shoot_day`, `project_context`, `project_progress`, `project_state`, `reading_memory_for_user`, `set_paper_edit`, `sync_script_scenes`
- **Realtime:** `live`, `project`, `projects:list`

### `/cast/[token]`

- **Tables:** `activity_feed`, `audit_logs`, `breakdown_categories`, `breakdown_elements`, `budget_items`, `call_sheet_acks`, `call_sheet_calls`, `call_sheets`, `campaigns`, `casting_audition_days`, `casting_audition_slots`, `casting_auditions`, `casting_candidate_photos`, `casting_candidate_tapes`, `casting_candidates`, `casting_history`, `casting_notes`, `casting_tape_requests`, `casting_tape_submissions`, `character_castings`, `character_media`, `characters`, `expenses`, `media`, `mood_board_items`, `mood_board_pins`, `mood_board_shares`, `mood_boards`, `post_cuts`, `post_items`, `post_notes`, `post_paths`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `project_documents`, `project_locations`, `projects`, `push_subscriptions`, `reading_corrections`, `reading_line_overrides`, `scene_characters`, `scene_media`, `scene_state_elements`, `scene_states`, `scenes`, `script_annotations`, `script_characters`, `set_log`, `shoot_days`, `shots`, `signing_requests`, `timeline_items`, `timesheets`, `transcript_lines`, `vendors`
- **Functions:** `accept_casting_tape`, `ack_call_sheet`, `get_casting_tape_request`, `get_my_account`, `get_shared_board`, `get_shared_lookbook`, `issue_call_sheet`, `move_shoot_day`, `project_context`, `project_progress`, `project_state`, `reading_memory_for_user`, `set_paper_edit`, `submit_casting_tape`, `sync_script_scenes`
- **Realtime:** `project`, `projects:list`

### `/cast`

- **Tables:** `activity_feed`, `audit_logs`, `breakdown_categories`, `breakdown_elements`, `budget_items`, `call_sheet_acks`, `call_sheet_calls`, `call_sheets`, `campaigns`, `casting_audition_days`, `casting_audition_slots`, `casting_auditions`, `casting_candidate_photos`, `casting_candidate_tapes`, `casting_candidates`, `casting_history`, `casting_notes`, `casting_tape_requests`, `casting_tape_submissions`, `character_castings`, `character_media`, `characters`, `expenses`, `media`, `mood_board_items`, `mood_board_pins`, `mood_board_shares`, `mood_boards`, `post_cuts`, `post_items`, `post_notes`, `post_paths`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `project_documents`, `project_locations`, `projects`, `push_subscriptions`, `reading_corrections`, `reading_line_overrides`, `scene_characters`, `scene_media`, `scene_state_elements`, `scene_states`, `scenes`, `script_annotations`, `script_characters`, `set_log`, `shoot_days`, `shots`, `signing_requests`, `timeline_items`, `timesheets`, `transcript_lines`, `vendors`
- **Functions:** `accept_casting_tape`, `ack_call_sheet`, `get_casting_tape_request`, `get_my_account`, `get_shared_board`, `get_shared_lookbook`, `issue_call_sheet`, `move_shoot_day`, `project_context`, `project_progress`, `project_state`, `reading_memory_for_user`, `set_paper_edit`, `submit_casting_tape`, `sync_script_scenes`
- **Realtime:** `project`, `projects:list`

### `/cavern`

- **Tables:** —

### `/community`

- **Tables:** —

### `/crew/[id]`

- **Tables:** `activity_feed`, `audit_logs`, `budget_items`, `campaigns`, `jobs`, `media`, `notifications`, `portfolio_blocks`, `portfolio_laurels`, `portfolio_media`, `portfolio_projects`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `projects`, `push_subscriptions`, `reports`, `scenes`, `scripts`, `timeline_items`
- **Functions:** `admin_close_job`, `admin_reported_item`, `admin_reported_message`, `admin_set_suspended`, `get_my_account`, `get_my_portfolio_page`, `get_person_credits`, `get_portfolio_page`, `get_recent_work`, `get_shared_portfolio`, `project_context`, `project_progress`, `project_state`
- **Realtime:** `lounge-presence`, `project`, `projects:list`

### `/crew`

- **Tables:** `activity_feed`, `audit_logs`, `budget_items`, `campaigns`, `crafts`, `jobs`, `notifications`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `projects`, `push_subscriptions`, `scripts`, `timeline_items`
- **Functions:** `get_my_account`, `my_crew_invitations`, `project_context`, `project_progress`, `project_state`, `respond_to_crew_invitation`
- **Realtime:** `lounge-presence`, `project`, `projects:list`

### `/editor`

- **Tables:** `activity_feed`, `ad_references`, `audit_logs`, `brand_rules`, `breakdown_categories`, `breakdown_dismissals`, `breakdown_elements`, `brief_questions`, `budget_items`, `call_sheet_acks`, `call_sheet_calls`, `call_sheets`, `campaigns`, `casting_audition_days`, `casting_audition_slots`, `casting_auditions`, `casting_candidate_photos`, `casting_candidate_tapes`, `casting_candidates`, `casting_history`, `casting_notes`, `casting_tape_requests`, `casting_tape_submissions`, `change_reviews`, `channel_presets`, `character_castings`, `character_media`, `characters`, `deliverables`, `entities`, `expenses`, `links`, `media`, `mood_board_items`, `mood_board_pins`, `mood_board_shares`, `mood_boards`, `notes`, `notifications`, `post_cuts`, `post_items`, `post_notes`, `post_paths`, `production_records`, `profiles`, `project_audio_references`, `project_beats`, `project_brief`, `project_crew`, `project_documents`, `project_formats`, `project_locations`, `projects`, `push_subscriptions`, `reading_corrections`, `reading_line_overrides`, `scene_characters`, `scene_elements`, `scene_media`, `scene_state_elements`, `scene_states`, `scenes`, `script_annotations`, `script_characters`, `script_metadata`, `script_revisions`, `script_stash`, `scripts`, `set_log`, `sfx_assets`, `shoot_days`, `shots`, `signing_requests`, `spotify_connections`, `story_interviews`, `timeline_items`, `timesheets`, `transcript_lines`, `vendors`, `writing_days`
- **Functions:** `accept_casting_tape`, `ack_call_sheet`, `add_script_annotation`, `advance_phase`, `breakdown_memory`, `get_casting_tape_request`, `get_my_account`, `get_my_ui_prefs`, `get_my_writing_prefs`, `get_shared_board`, `get_shared_lookbook`, `issue_call_sheet`, `log_writing`, `move_shoot_day`, `my_crew_invitations`, `my_record_kinds`, `patch_project_settings`, `project_context`, `project_progress`, `project_state`, `projects_progress`, `reading_memory_for_user`, `report_client_error`, `respond_to_crew_invitation`, `set_my_ui_prefs`, `set_paper_edit`, `submit_casting_tape`, `sync_script_scenes`, `tag_scene_element`
- **Realtime:** `live`, `notes`, `presence:project`, `prod-records`, `project`, `projects:list`, `script`

### `/hub/[id]`

- **Tables:** `audit_logs`, `budget_items`, `campaigns`, `hub_incident_updates`, `hub_posts`, `hub_reads`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `projects`, `push_subscriptions`, `timeline_items`
- **Functions:** `admin_case_study_projects`, `get_my_account`, `hub_case_study_project`, `project_context`, `project_progress`, `project_state`
- **Realtime:** `project`, `projects:list`

### `/hub/help/[id]`

- **Tables:** `audit_logs`, `budget_items`, `campaigns`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `projects`, `push_subscriptions`, `support_case_messages`, `support_cases`, `timeline_items`
- **Functions:** `get_my_account`, `project_context`, `project_progress`, `project_state`
- **Realtime:** `project`, `projects:list`

### `/hub/help`

- **Tables:** `audit_logs`, `budget_items`, `campaigns`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `projects`, `push_subscriptions`, `support_case_messages`, `support_cases`, `timeline_items`
- **Functions:** `get_my_account`, `project_context`, `project_progress`, `project_state`
- **Realtime:** `project`, `projects:list`

### `/hub`

- **Tables:** —

### `/jobs/[id]`

- **Tables:** `audit_logs`, `budget_items`, `campaigns`, `job_applications`, `jobs`, `notifications`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `projects`, `push_subscriptions`, `timeline_items`
- **Functions:** `get_my_account`, `project_context`, `project_progress`, `project_state`, `respond_to_application`
- **Realtime:** `project`, `projects:list`

### `/jobs`

- **Tables:** `activity_feed`, `audit_logs`, `budget_items`, `campaigns`, `crafts`, `job_applications`, `jobs`, `notifications`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `projects`, `push_subscriptions`, `reports`, `timeline_items`
- **Functions:** `admin_close_job`, `admin_reported_item`, `admin_reported_message`, `admin_set_suspended`, `get_my_account`, `project_context`, `project_progress`, `project_state`, `respond_to_application`
- **Realtime:** `project`, `projects:list`

### `/lounge`

- **Tables:** `activity_feed`, `audit_logs`, `breakdown_categories`, `breakdown_elements`, `brief_questions`, `budget_items`, `call_sheet_acks`, `call_sheet_calls`, `call_sheets`, `campaigns`, `casting_candidates`, `channel_members`, `channel_presets`, `channels`, `character_castings`, `character_media`, `characters`, `discord_integrations`, `expenses`, `hub_posts`, `hub_reads`, `jobs`, `media`, `messages`, `mood_board_items`, `mood_board_pins`, `mood_board_shares`, `mood_boards`, `notifications`, `portfolio_projects`, `post_cuts`, `post_items`, `post_notes`, `post_paths`, `production_records`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `project_documents`, `project_formats`, `project_locations`, `project_tasks`, `projects`, `push_subscriptions`, `reading_corrections`, `reading_line_overrides`, `reports`, `scene_characters`, `scene_media`, `scene_state_elements`, `scene_states`, `scenes`, `script_annotations`, `script_characters`, `scripts`, `set_log`, `shoot_days`, `shots`, `signing_requests`, `timeline_items`, `timesheets`, `transcript_lines`, `vendors`
- **Functions:** `ack_call_sheet`, `admin_close_job`, `admin_reported_item`, `admin_reported_message`, `admin_set_suspended`, `advance_phase`, `can_manage_channel`, `can_post_channel`, `edit_message`, `get_my_account`, `get_my_ui_prefs`, `get_shared_board`, `get_shared_lookbook`, `has_discord_webhook`, `issue_call_sheet`, `lounge_unread`, `mark_lounge_read`, `move_shoot_day`, `my_crew_invitations`, `my_record_kinds`, `patch_project_settings`, `pin_message`, `project_context`, `project_progress`, `project_state`, `projects_progress`, `reading_memory_for_user`, `respond_to_crew_invitation`, `search_lounge`, `set_my_ui_prefs`, `set_paper_edit`, `sync_script_scenes`, `toggle_message_reaction`
- **Realtime:** `chan`, `dm`, `lounge-presence`, `lounge-unread`, `prod-records`, `project`, `projects:list`, `thread`, `typing`, `voice`

### `/m/[id]`

- **Tables:** `crafts`
- **Functions:** `get_portfolio_page`, `get_published_media`, `get_shared_portfolio`, `list_public_portfolios`
- **Storage:** `project-media`

### `/`

- **Tables:** `activity_feed`, `audit_logs`, `brain_decisions`, `breakdown_categories`, `breakdown_dismissals`, `breakdown_elements`, `brief_questions`, `budget_items`, `call_sheet_acks`, `call_sheet_calls`, `call_sheets`, `campaigns`, `capabilities`, `casting_audition_days`, `casting_audition_slots`, `casting_auditions`, `casting_candidate_photos`, `casting_candidate_tapes`, `casting_candidates`, `casting_history`, `casting_notes`, `casting_tape_requests`, `casting_tape_submissions`, `channel_presets`, `channels`, `character_castings`, `character_media`, `characters`, `craft_capabilities`, `crafts`, `crew_capability_overrides`, `expenses`, `guide_progress`, `hub_incident_updates`, `hub_posts`, `hub_reads`, `job_applications`, `jobs`, `media`, `messages`, `mood_board_items`, `mood_board_pins`, `mood_board_shares`, `mood_boards`, `notifications`, `portfolio_blocks`, `portfolio_laurels`, `portfolio_media`, `portfolio_projects`, `post_cuts`, `post_items`, `post_notes`, `post_paths`, `production_records`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `project_crew_crafts`, `project_documents`, `project_formats`, `project_guide_ticks`, `project_locations`, `project_tasks`, `projects`, `push_subscriptions`, `reading_corrections`, `reading_line_overrides`, `scene_characters`, `scene_elements`, `scene_media`, `scene_state_elements`, `scene_states`, `scenes`, `script_annotations`, `script_characters`, `scripts`, `set_log`, `shoot_days`, `shots`, `signing_requests`, `timeline_items`, `timesheets`, `transcript_lines`, `vendors`
- **Functions:** `accept_casting_tape`, `ack_call_sheet`, `advance_phase`, `breakdown_memory`, `decline_signing`, `edit_message`, `get_casting_tape_request`, `get_my_account`, `get_my_portfolio_page`, `get_my_ui_prefs`, `get_platform_stats`, `get_portfolio_page`, `get_recent_work`, `get_shared_board`, `get_shared_lookbook`, `get_shared_portfolio`, `issue_call_sheet`, `lounge_unread`, `mark_lounge_read`, `move_shoot_day`, `my_capabilities`, `my_crew_invitations`, `my_record_kinds`, `patch_project_settings`, `pin_message`, `project_context`, `project_progress`, `project_state`, `projects_over_budget`, `projects_progress`, `reading_memory_for_user`, `request_capability`, `respond_to_application`, `respond_to_crew_invitation`, `search_lounge`, `set_my_ui_prefs`, `set_paper_edit`, `sign_document`, `submit_casting_tape`, `sync_script_scenes`, `tag_scene_element`, `toggle_message_reaction`, `void_signing`
- **Storage:** `project-media`
- **Realtime:** `chan`, `live`, `notif`, `prod-records`, `project`, `projects:list`

### `/portfolio/manage`

- **Tables:** `audit_logs`, `budget_items`, `campaigns`, `media`, `portfolio_blocks`, `portfolio_laurels`, `portfolio_media`, `portfolio_projects`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `project_formats`, `projects`, `push_subscriptions`, `scenes`, `scripts`, `timeline_items`
- **Functions:** `get_my_account`, `get_my_portfolio_page`, `get_portfolio_page`, `get_recent_work`, `get_shared_portfolio`, `project_context`, `project_progress`, `project_state`
- **Storage:** `project-media`
- **Realtime:** `project`, `projects:list`

### `/portfolio`

- **Tables:** `audit_logs`, `budget_items`, `campaigns`, `media`, `portfolio_blocks`, `portfolio_laurels`, `portfolio_media`, `portfolio_projects`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `projects`, `push_subscriptions`, `scenes`, `scripts`, `timeline_items`
- **Functions:** `get_my_account`, `get_my_portfolio_page`, `get_portfolio_page`, `get_recent_work`, `get_shared_portfolio`, `project_context`, `project_progress`, `project_state`
- **Realtime:** `project`, `projects:list`

### `/profile`

- **Tables:** `activity_feed`, `audit_logs`, `breakdown_categories`, `breakdown_elements`, `budget_items`, `call_sheet_acks`, `call_sheet_calls`, `call_sheets`, `campaigns`, `casting_candidates`, `character_castings`, `character_media`, `characters`, `crafts`, `expenses`, `jobs`, `media`, `mood_board_items`, `mood_board_pins`, `mood_board_shares`, `mood_boards`, `notifications`, `post_cuts`, `post_items`, `post_notes`, `post_paths`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `project_documents`, `project_locations`, `projects`, `push_subscriptions`, `reading_corrections`, `reading_line_overrides`, `scene_characters`, `scene_media`, `scene_state_elements`, `scene_states`, `scenes`, `script_annotations`, `script_characters`, `scripts`, `set_log`, `shoot_days`, `shots`, `signing_requests`, `timeline_items`, `timesheets`, `transcript_lines`, `unavailability`, `vendors`
- **Functions:** `ack_call_sheet`, `get_my_account`, `get_shared_board`, `get_shared_lookbook`, `issue_call_sheet`, `move_shoot_day`, `project_availability`, `project_context`, `project_progress`, `project_state`, `reading_memory_for_user`, `set_paper_edit`, `sync_script_scenes`
- **Realtime:** `live`, `project`, `projects:list`

### `/projects/[id]`

- **Tables:** `activity_feed`, `audit_logs`, `brain_decisions`, `breakdown_categories`, `breakdown_dismissals`, `breakdown_elements`, `brief_questions`, `budget_items`, `call_sheet_acks`, `call_sheet_calls`, `call_sheets`, `campaigns`, `capabilities`, `casting_audition_days`, `casting_audition_slots`, `casting_auditions`, `casting_candidate_photos`, `casting_candidate_tapes`, `casting_candidates`, `casting_history`, `casting_notes`, `casting_tape_requests`, `casting_tape_submissions`, `channel_members`, `channel_presets`, `channels`, `character_castings`, `character_media`, `characters`, `craft_capabilities`, `crafts`, `crew_capability_overrides`, `discord_integrations`, `entities`, `expenses`, `guide_progress`, `item_versions`, `links`, `media`, `messages`, `mood_board_items`, `mood_board_pins`, `mood_board_shares`, `mood_boards`, `notifications`, `portfolio_projects`, `post_cuts`, `post_items`, `post_notes`, `post_paths`, `production_records`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `project_crew_crafts`, `project_documents`, `project_formats`, `project_guide_ticks`, `project_locations`, `project_tasks`, `projects`, `push_subscriptions`, `reading_corrections`, `reading_line_overrides`, `review_comments`, `review_links`, `scene_characters`, `scene_elements`, `scene_media`, `scene_state_elements`, `scene_states`, `scenes`, `script_annotations`, `script_characters`, `scripts`, `set_log`, `shoot_days`, `shots`, `signing_requests`, `timeline_items`, `timesheets`, `transcript_lines`, `vendors`
- **Functions:** `accept_casting_tape`, `ack_call_sheet`, `add_review_comment`, `advance_phase`, `breakdown_memory`, `can_manage_channel`, `can_post_channel`, `decide_review`, `decline_signing`, `edit_message`, `get_casting_tape_request`, `get_my_account`, `get_my_ui_prefs`, `get_shared_board`, `get_shared_lookbook`, `has_discord_webhook`, `issue_call_sheet`, `lounge_unread`, `mark_lounge_read`, `move_shoot_day`, `my_capabilities`, `my_crew_invitations`, `my_record_kinds`, `patch_project_settings`, `pin_message`, `project_context`, `project_progress`, `project_state`, `projects_progress`, `reading_memory_for_user`, `request_capability`, `respond_to_crew_invitation`, `restore_draft_version`, `search_lounge`, `set_my_ui_prefs`, `set_paper_edit`, `sign_document`, `submit_casting_tape`, `sync_script_scenes`, `tag_scene_element`, `toggle_message_reaction`, `void_signing`
- **Realtime:** `chan`, `live`, `lounge-presence`, `presence:project`, `prod-records`, `project`, `projects:list`, `script`

### `/projects/[id]/pitch`

- **Tables:** `activity_feed`, `audit_logs`, `breakdown_categories`, `breakdown_elements`, `budget_items`, `call_sheet_acks`, `call_sheet_calls`, `call_sheets`, `campaigns`, `casting_candidates`, `character_castings`, `character_media`, `characters`, `expenses`, `media`, `mood_board_items`, `mood_board_pins`, `mood_board_shares`, `mood_boards`, `notifications`, `portfolio_blocks`, `portfolio_laurels`, `portfolio_media`, `portfolio_projects`, `post_cuts`, `post_items`, `post_notes`, `post_paths`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `project_documents`, `project_locations`, `project_tasks`, `projects`, `push_subscriptions`, `reading_corrections`, `reading_line_overrides`, `scene_characters`, `scene_media`, `scene_state_elements`, `scene_states`, `scenes`, `script_annotations`, `script_characters`, `scripts`, `set_log`, `shoot_days`, `shots`, `signing_requests`, `timeline_items`, `timesheets`, `transcript_lines`, `vendors`
- **Functions:** `ack_call_sheet`, `get_my_account`, `get_my_portfolio_page`, `get_portfolio_page`, `get_recent_work`, `get_shared_board`, `get_shared_lookbook`, `get_shared_portfolio`, `issue_call_sheet`, `move_shoot_day`, `my_crew_invitations`, `project_context`, `project_progress`, `project_state`, `reading_memory_for_user`, `respond_to_crew_invitation`, `set_paper_edit`, `sync_script_scenes`
- **Realtime:** `project`, `projects:list`

### `/projects/[id]/world`

- **Tables:** `worlds`

### `/projects`

- **Tables:** `activity_feed`, `audit_logs`, `brief_questions`, `budget_items`, `call_sheet_acks`, `campaigns`, `channel_members`, `channel_presets`, `channels`, `discord_integrations`, `media`, `production_records`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `project_formats`, `project_tasks`, `projects`, `push_subscriptions`, `scenes`, `scripts`, `timeline_items`, `timesheets`
- **Functions:** `advance_phase`, `can_manage_channel`, `can_post_channel`, `get_my_account`, `has_discord_webhook`, `my_record_kinds`, `patch_project_settings`, `project_context`, `project_progress`, `project_state`, `projects_progress`
- **Realtime:** `prod-records`, `project`, `projects:list`

### `/settings`

- **Tables:** `activity_feed`, `audit_logs`, `breakdown_categories`, `breakdown_elements`, `budget_items`, `calendar_feeds`, `call_sheet_acks`, `call_sheet_calls`, `call_sheets`, `campaigns`, `casting_candidates`, `character_castings`, `character_media`, `characters`, `expenses`, `jobs`, `media`, `mood_board_items`, `mood_board_pins`, `mood_board_shares`, `mood_boards`, `notifications`, `post_cuts`, `post_items`, `post_notes`, `post_paths`, `profiles`, `project_audio_references`, `project_beats`, `project_brief`, `project_crew`, `project_documents`, `project_locations`, `projects`, `push_subscriptions`, `reading_corrections`, `reading_line_overrides`, `scene_characters`, `scene_media`, `scene_state_elements`, `scene_states`, `scenes`, `script_annotations`, `script_characters`, `scripts`, `set_log`, `sfx_assets`, `shoot_days`, `shots`, `signing_requests`, `timeline_items`, `timesheets`, `transcript_lines`, `vendors`
- **Functions:** `account_deletion_plan`, `ack_call_sheet`, `delete_my_account`, `get_my_account`, `get_my_ui_prefs`, `get_shared_board`, `get_shared_lookbook`, `issue_call_sheet`, `move_shoot_day`, `project_context`, `project_progress`, `project_state`, `reading_memory_for_user`, `set_my_ui_prefs`, `set_paper_edit`, `sync_script_scenes`, `transfer_project`
- **Realtime:** `live`, `project`, `projects:list`

### `/showcase`

- **Tables:** —
- **Functions:** `get_public_showcase`

### `/soundtrack`

- **Tables:** `activity_feed`, `audit_logs`, `breakdown_categories`, `breakdown_elements`, `brief_questions`, `budget_items`, `call_sheet_acks`, `call_sheet_calls`, `call_sheets`, `campaigns`, `casting_candidates`, `channel_presets`, `character_castings`, `character_media`, `characters`, `expenses`, `media`, `mood_board_items`, `mood_board_pins`, `mood_board_shares`, `mood_boards`, `post_cuts`, `post_items`, `post_notes`, `post_paths`, `profiles`, `project_audio_references`, `project_beats`, `project_brief`, `project_crew`, `project_documents`, `project_formats`, `project_locations`, `projects`, `push_subscriptions`, `reading_corrections`, `reading_line_overrides`, `scene_characters`, `scene_media`, `scene_state_elements`, `scene_states`, `scenes`, `script_annotations`, `script_characters`, `script_revisions`, `scripts`, `set_log`, `sfx_assets`, `shoot_days`, `shots`, `signing_requests`, `spotify_connections`, `timeline_items`, `timesheets`, `transcript_lines`, `vendors`
- **Functions:** `ack_call_sheet`, `get_my_account`, `get_shared_board`, `get_shared_lookbook`, `issue_call_sheet`, `move_shoot_day`, `project_context`, `project_progress`, `project_state`, `reading_memory_for_user`, `report_client_error`, `set_paper_edit`, `sync_script_scenes`
- **Realtime:** `live`, `presence:project`, `project`, `projects:list`

### `/split`

- **Tables:** —

### `/studio`

- **Tables:** `activity_feed`, `ad_references`, `audit_logs`, `brain_decisions`, `brand_rules`, `breakdown_categories`, `breakdown_dismissals`, `breakdown_elements`, `brief_questions`, `budget_fringes`, `budget_item_fringes`, `budget_items`, `budget_templates`, `call_sheet_acks`, `call_sheet_calls`, `call_sheets`, `campaigns`, `capabilities`, `casting_audition_days`, `casting_audition_slots`, `casting_auditions`, `casting_candidate_photos`, `casting_candidate_tapes`, `casting_candidates`, `casting_history`, `casting_notes`, `casting_tape_requests`, `casting_tape_submissions`, `change_acknowledgements`, `channel_members`, `channel_presets`, `channels`, `character_arcs`, `character_cards`, `character_castings`, `character_media`, `character_relationships`, `characters`, `craft_capabilities`, `crafts`, `credit_requests`, `crew_capability_overrides`, `deliverables`, `discord_integrations`, `entities`, `expenses`, `guide_progress`, `item_versions`, `job_applications`, `jobs`, `links`, `media`, `mood_board_items`, `mood_board_pins`, `mood_board_shares`, `mood_boards`, `notes`, `notifications`, `portfolio_projects`, `post_cuts`, `post_items`, `post_notes`, `post_paths`, `production_records`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `project_crew_crafts`, `project_documents`, `project_formats`, `project_guide_ticks`, `project_items`, `project_locations`, `project_tasks`, `projects`, `push_subscriptions`, `reading_corrections`, `reading_line_overrides`, `reports`, `review_comments`, `review_links`, `scene_characters`, `scene_elements`, `scene_media`, `scene_state_elements`, `scene_states`, `scenes`, `schedule_versions`, `script_annotations`, `script_characters`, `script_revisions`, `scripts`, `set_log`, `shoot_days`, `shots`, `signing_requests`, `tax_profiles`, `timeline_items`, `timesheets`, `transcript_lines`, `unavailability`, `vendors`, `worlds`
- **Functions:** `accept_casting_tape`, `ack_call_sheet`, `add_review_comment`, `admin_case_study_projects`, `admin_close_job`, `admin_reported_item`, `admin_reported_message`, `admin_set_suspended`, `advance_phase`, `append_to_script`, `breakdown_memory`, `can_manage_channel`, `can_post_channel`, `decide_review`, `decline_signing`, `get_casting_tape_request`, `get_my_account`, `get_my_ui_prefs`, `get_shared_board`, `get_shared_lookbook`, `get_shared_project_id`, `has_discord_webhook`, `hub_case_study_project`, `issue_call_sheet`, `move_shoot_day`, `my_capabilities`, `my_crew_invitations`, `my_record_kinds`, `patch_project_settings`, `project_availability`, `project_context`, `project_progress`, `project_state`, `projects_progress`, `reading_memory_for_user`, `request_capability`, `respond_to_application`, `respond_to_crew_invitation`, `restore_draft_version`, `set_arc_positions`, `set_my_ui_prefs`, `set_paper_edit`, `sign_document`, `submit_casting_tape`, `sync_script_scenes`, `tag_scene_element`, `void_signing`
- **Realtime:** `activity`, `live`, `lounge-presence`, `notes`, `presence:project`, `prod-records`, `project`, `projects:list`, `script`

### `/today`

- **Tables:** —

### `/welcome`

- **Tables:** `activity_feed`, `audit_logs`, `brief_questions`, `budget_items`, `call_sheet_acks`, `campaigns`, `channel_members`, `channel_presets`, `channels`, `crafts`, `discord_integrations`, `jobs`, `media`, `notifications`, `production_records`, `profiles`, `project_beats`, `project_brief`, `project_crew`, `project_formats`, `project_tasks`, `projects`, `push_subscriptions`, `scenes`, `scripts`, `timeline_items`, `timesheets`
- **Functions:** `advance_phase`, `can_manage_channel`, `can_post_channel`, `get_my_account`, `get_my_ui_prefs`, `has_discord_webhook`, `my_record_kinds`, `patch_project_settings`, `project_context`, `project_progress`, `project_state`, `projects_progress`, `set_my_ui_prefs`
- **Realtime:** `prod-records`, `project`, `projects:list`

### `/api/calendar/[token]`

- **Tables:** —
- **Functions:** `calendar_feed`

### `/api/discord/notify`

- **Tables:** `channels`, `discord_integrations`, `profiles`

### `/api/discord/test`

- **Tables:** —

### `/api/links`

- **Tables:** —

### `/api/push/dispatch`

- **Tables:** `notifications`, `profiles`, `push_subscriptions`

### `/api/references/films`

- **Tables:** —

### `/api/references/search`

- **Tables:** —

### `/api/time`

- **Tables:** —

## Tables → routes

| Table | Used by |
|---|---|
| `activity_feed` | `/b/[token]`, `/p/[token]`, `/shared/[token]`, `/admin/path`, `/auth/callback`, `/auth`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/crew/[id]`, `/crew`, `/editor`, `/jobs`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/projects`, `/settings`, `/soundtrack`, `/studio`, `/welcome` |
| `ad_references` | `/editor`, `/studio` |
| `audit_logs` | `/b/[token]`, `/p/[token]`, `/shared/[token]`, `/admin/analytics`, `/admin/audit-logs`, `/admin/brief-questions`, `/admin/channel-presets`, `/admin/crafts`, `/admin/errors`, `/admin/formats`, `/admin/hub`, `/admin`, `/admin/path`, `/admin/reports`, `/admin/support`, `/admin/users`, `/auth/callback`, `/auth`, `/auth/spotify-callback`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/crew/[id]`, `/crew`, `/editor`, `/hub/[id]`, `/hub/help/[id]`, `/hub/help`, `/jobs/[id]`, `/jobs`, `/lounge`, `/`, `/portfolio/manage`, `/portfolio`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/projects`, `/settings`, `/soundtrack`, `/studio`, `/welcome` |
| `brain_decisions` | `/`, `/projects/[id]`, `/studio` |
| `brand_rules` | `/editor`, `/studio` |
| `breakdown_categories` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `breakdown_dismissals` | `/editor`, `/`, `/projects/[id]`, `/studio` |
| `breakdown_elements` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `brief_questions` | `/admin/brief-questions`, `/call/[id]`, `/editor`, `/lounge`, `/`, `/projects/[id]`, `/projects`, `/soundtrack`, `/studio`, `/welcome` |
| `budget_alerts` | **no route** (server-side, triggers or functions only) |
| `budget_fringes` | `/studio` |
| `budget_item_fringes` | `/studio` |
| `budget_items` | `/b/[token]`, `/p/[token]`, `/shared/[token]`, `/admin/analytics`, `/admin/audit-logs`, `/admin/brief-questions`, `/admin/channel-presets`, `/admin/crafts`, `/admin/errors`, `/admin/formats`, `/admin/hub`, `/admin`, `/admin/path`, `/admin/reports`, `/admin/support`, `/admin/users`, `/auth/callback`, `/auth`, `/auth/spotify-callback`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/crew/[id]`, `/crew`, `/editor`, `/hub/[id]`, `/hub/help/[id]`, `/hub/help`, `/jobs/[id]`, `/jobs`, `/lounge`, `/`, `/portfolio/manage`, `/portfolio`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/projects`, `/settings`, `/soundtrack`, `/studio`, `/welcome` |
| `budget_templates` | `/studio` |
| `calendar_feeds` | `/settings` |
| `call_sheet_acks` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/projects`, `/settings`, `/soundtrack`, `/studio`, `/welcome` |
| `call_sheet_calls` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `call_sheets` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `campaigns` | `/b/[token]`, `/p/[token]`, `/shared/[token]`, `/admin/analytics`, `/admin/audit-logs`, `/admin/brief-questions`, `/admin/channel-presets`, `/admin/crafts`, `/admin/errors`, `/admin/formats`, `/admin/hub`, `/admin`, `/admin/path`, `/admin/reports`, `/admin/support`, `/admin/users`, `/auth/callback`, `/auth`, `/auth/spotify-callback`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/crew/[id]`, `/crew`, `/editor`, `/hub/[id]`, `/hub/help/[id]`, `/hub/help`, `/jobs/[id]`, `/jobs`, `/lounge`, `/`, `/portfolio/manage`, `/portfolio`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/projects`, `/settings`, `/soundtrack`, `/studio`, `/welcome` |
| `capabilities` | `/admin/path`, `/`, `/projects/[id]`, `/studio` |
| `casting_audition_days` | `/cast/[token]`, `/cast`, `/editor`, `/`, `/projects/[id]`, `/studio` |
| `casting_audition_slots` | `/cast/[token]`, `/cast`, `/editor`, `/`, `/projects/[id]`, `/studio` |
| `casting_auditions` | `/cast/[token]`, `/cast`, `/editor`, `/`, `/projects/[id]`, `/studio` |
| `casting_candidate_photos` | `/cast/[token]`, `/cast`, `/editor`, `/`, `/projects/[id]`, `/studio` |
| `casting_candidate_tapes` | `/cast/[token]`, `/cast`, `/editor`, `/`, `/projects/[id]`, `/studio` |
| `casting_candidates` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `casting_history` | `/cast/[token]`, `/cast`, `/editor`, `/`, `/projects/[id]`, `/studio` |
| `casting_notes` | `/cast/[token]`, `/cast`, `/editor`, `/`, `/projects/[id]`, `/studio` |
| `casting_tape_requests` | `/cast/[token]`, `/cast`, `/editor`, `/`, `/projects/[id]`, `/studio` |
| `casting_tape_submissions` | `/cast/[token]`, `/cast`, `/editor`, `/`, `/projects/[id]`, `/studio` |
| `change_acknowledgements` | `/studio` |
| `change_reviews` | `/editor` |
| `channel_members` | `/lounge`, `/projects/[id]`, `/projects`, `/studio`, `/welcome` |
| `channel_presets` | `/admin/brief-questions`, `/admin/channel-presets`, `/call/[id]`, `/editor`, `/lounge`, `/`, `/projects/[id]`, `/projects`, `/soundtrack`, `/studio`, `/welcome` |
| `channels` | `/lounge`, `/`, `/projects/[id]`, `/projects`, `/studio`, `/welcome`, `/api/discord/notify` |
| `character_arcs` | `/studio` |
| `character_cards` | `/studio` |
| `character_castings` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `character_media` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `character_relationships` | `/studio` |
| `characters` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `client_errors` | **no route** (server-side, triggers or functions only) |
| `context_notices` | **no route** (server-side, triggers or functions only) |
| `craft_capabilities` | `/admin/path`, `/`, `/projects/[id]`, `/studio` |
| `crafts` | `/b/[token]`, `/p/[token]`, `/portfolios`, `/review/[token]`, `/s/[token]`, `/shared/[token]`, `/sign/[token]`, `/u/[handle]`, `/admin/brief-questions`, `/admin/crafts`, `/crew`, `/jobs`, `/m/[id]`, `/`, `/profile`, `/projects/[id]`, `/studio`, `/welcome` |
| `credit_requests` | `/shared/[token]`, `/studio` |
| `crew_capability_overrides` | `/admin/path`, `/`, `/projects/[id]`, `/studio` |
| `deliverables` | `/editor`, `/studio` |
| `discord_integrations` | `/lounge`, `/projects/[id]`, `/projects`, `/studio`, `/welcome`, `/api/discord/notify` |
| `entities` | `/editor`, `/projects/[id]`, `/studio` |
| `expenses` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `guide_progress` | `/`, `/projects/[id]`, `/studio` |
| `hidden_messages` | **no route** (server-side, triggers or functions only) |
| `hub_incident_updates` | `/admin/hub`, `/hub/[id]`, `/` |
| `hub_posts` | `/admin/hub`, `/admin`, `/hub/[id]`, `/lounge`, `/` |
| `hub_reads` | `/admin/hub`, `/admin`, `/hub/[id]`, `/lounge`, `/` |
| `item_versions` | `/review/[token]`, `/projects/[id]`, `/studio` |
| `job_applications` | `/jobs/[id]`, `/jobs`, `/`, `/studio` |
| `jobs` | `/p/[token]`, `/auth/callback`, `/auth`, `/crew/[id]`, `/crew`, `/jobs/[id]`, `/jobs`, `/lounge`, `/`, `/profile`, `/settings`, `/studio`, `/welcome` |
| `links` | `/editor`, `/projects/[id]`, `/studio` |
| `lounge_reads` | **no route** (server-side, triggers or functions only) |
| `media` | `/b/[token]`, `/p/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/crew/[id]`, `/editor`, `/lounge`, `/`, `/portfolio/manage`, `/portfolio`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/projects`, `/settings`, `/soundtrack`, `/studio`, `/welcome` |
| `messages` | `/lounge`, `/`, `/projects/[id]` |
| `mood_board_items` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `mood_board_pins` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `mood_board_shares` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `mood_boards` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `notes` | `/editor`, `/studio` |
| `notifications` | `/p/[token]`, `/shared/[token]`, `/auth/callback`, `/auth`, `/crew/[id]`, `/crew`, `/editor`, `/jobs/[id]`, `/jobs`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/studio`, `/welcome`, `/api/push/dispatch` |
| `path_rules` | `/admin/path` |
| `phase_gates` | **no route** (server-side, triggers or functions only) |
| `portfolio_blocks` | `/p/[token]`, `/crew/[id]`, `/`, `/portfolio/manage`, `/portfolio`, `/projects/[id]/pitch` |
| `portfolio_laurels` | `/p/[token]`, `/crew/[id]`, `/`, `/portfolio/manage`, `/portfolio`, `/projects/[id]/pitch` |
| `portfolio_media` | `/p/[token]`, `/crew/[id]`, `/`, `/portfolio/manage`, `/portfolio`, `/projects/[id]/pitch` |
| `portfolio_projects` | `/p/[token]`, `/crew/[id]`, `/lounge`, `/`, `/portfolio/manage`, `/portfolio`, `/projects/[id]`, `/projects/[id]/pitch`, `/studio` |
| `post_cuts` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `post_items` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `post_notes` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `post_paths` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `production_record_departments` | **no route** (server-side, triggers or functions only) |
| `production_records` | `/editor`, `/lounge`, `/`, `/projects/[id]`, `/projects`, `/studio`, `/welcome` |
| `profiles` | `/b/[token]`, `/p/[token]`, `/shared/[token]`, `/admin/analytics`, `/admin/audit-logs`, `/admin/brief-questions`, `/admin/channel-presets`, `/admin/crafts`, `/admin/errors`, `/admin/formats`, `/admin/hub`, `/admin`, `/admin/path`, `/admin/reports`, `/admin/support`, `/admin/users`, `/auth/callback`, `/auth`, `/auth/spotify-callback`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/crew/[id]`, `/crew`, `/editor`, `/hub/[id]`, `/hub/help/[id]`, `/hub/help`, `/jobs/[id]`, `/jobs`, `/lounge`, `/`, `/portfolio/manage`, `/portfolio`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/projects`, `/settings`, `/soundtrack`, `/studio`, `/welcome`, `/api/discord/notify`, `/api/push/dispatch` |
| `project_audio_references` | `/editor`, `/settings`, `/soundtrack` |
| `project_beats` | `/b/[token]`, `/p/[token]`, `/shared/[token]`, `/admin/analytics`, `/admin/audit-logs`, `/admin/brief-questions`, `/admin/channel-presets`, `/admin/crafts`, `/admin/errors`, `/admin/formats`, `/admin/hub`, `/admin`, `/admin/path`, `/admin/reports`, `/admin/support`, `/admin/users`, `/auth/callback`, `/auth`, `/auth/spotify-callback`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/crew/[id]`, `/crew`, `/editor`, `/hub/[id]`, `/hub/help/[id]`, `/hub/help`, `/jobs/[id]`, `/jobs`, `/lounge`, `/`, `/portfolio/manage`, `/portfolio`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/projects`, `/settings`, `/soundtrack`, `/studio`, `/welcome` |
| `project_brief` | `/b/[token]`, `/p/[token]`, `/shared/[token]`, `/admin/analytics`, `/admin/audit-logs`, `/admin/brief-questions`, `/admin/channel-presets`, `/admin/crafts`, `/admin/errors`, `/admin/formats`, `/admin/hub`, `/admin`, `/admin/path`, `/admin/reports`, `/admin/support`, `/admin/users`, `/auth/callback`, `/auth`, `/auth/spotify-callback`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/crew/[id]`, `/crew`, `/editor`, `/hub/[id]`, `/hub/help/[id]`, `/hub/help`, `/jobs/[id]`, `/jobs`, `/lounge`, `/`, `/portfolio/manage`, `/portfolio`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/projects`, `/settings`, `/soundtrack`, `/studio`, `/welcome` |
| `project_crew` | `/b/[token]`, `/p/[token]`, `/shared/[token]`, `/admin/analytics`, `/admin/audit-logs`, `/admin/brief-questions`, `/admin/channel-presets`, `/admin/crafts`, `/admin/errors`, `/admin/formats`, `/admin/hub`, `/admin`, `/admin/path`, `/admin/reports`, `/admin/support`, `/admin/users`, `/auth/callback`, `/auth`, `/auth/spotify-callback`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/crew/[id]`, `/crew`, `/editor`, `/hub/[id]`, `/hub/help/[id]`, `/hub/help`, `/jobs/[id]`, `/jobs`, `/lounge`, `/`, `/portfolio/manage`, `/portfolio`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/projects`, `/settings`, `/soundtrack`, `/studio`, `/welcome` |
| `project_crew_crafts` | `/admin/path`, `/`, `/projects/[id]`, `/studio` |
| `project_documents` | `/b/[token]`, `/shared/[token]`, `/sign/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `project_formats` | `/admin/brief-questions`, `/admin/formats`, `/call/[id]`, `/editor`, `/lounge`, `/`, `/portfolio/manage`, `/projects/[id]`, `/projects`, `/soundtrack`, `/studio`, `/welcome` |
| `project_guide_ticks` | `/`, `/projects/[id]`, `/studio` |
| `project_items` | `/studio` |
| `project_locations` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `project_tasks` | `/lounge`, `/`, `/projects/[id]`, `/projects/[id]/pitch`, `/projects`, `/studio`, `/welcome` |
| `projects` | `/b/[token]`, `/p/[token]`, `/shared/[token]`, `/admin/analytics`, `/admin/audit-logs`, `/admin/brief-questions`, `/admin/channel-presets`, `/admin/crafts`, `/admin/errors`, `/admin/formats`, `/admin/hub`, `/admin`, `/admin/path`, `/admin/reports`, `/admin/support`, `/admin/users`, `/auth/callback`, `/auth`, `/auth/spotify-callback`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/crew/[id]`, `/crew`, `/editor`, `/hub/[id]`, `/hub/help/[id]`, `/hub/help`, `/jobs/[id]`, `/jobs`, `/lounge`, `/`, `/portfolio/manage`, `/portfolio`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/projects`, `/settings`, `/soundtrack`, `/studio`, `/welcome` |
| `push_subscriptions` | `/b/[token]`, `/p/[token]`, `/shared/[token]`, `/admin/analytics`, `/admin/audit-logs`, `/admin/brief-questions`, `/admin/channel-presets`, `/admin/crafts`, `/admin/errors`, `/admin/formats`, `/admin/hub`, `/admin`, `/admin/path`, `/admin/reports`, `/admin/support`, `/admin/users`, `/auth/callback`, `/auth`, `/auth/spotify-callback`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/crew/[id]`, `/crew`, `/editor`, `/hub/[id]`, `/hub/help/[id]`, `/hub/help`, `/jobs/[id]`, `/jobs`, `/lounge`, `/`, `/portfolio/manage`, `/portfolio`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/projects`, `/settings`, `/soundtrack`, `/studio`, `/welcome`, `/api/push/dispatch` |
| `reading_corrections` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `reading_line_overrides` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `reading_memory` | **no route** (server-side, triggers or functions only) |
| `reports` | `/p/[token]`, `/admin`, `/admin/reports`, `/crew/[id]`, `/jobs`, `/lounge`, `/studio` |
| `review_comments` | `/review/[token]`, `/projects/[id]`, `/studio` |
| `review_links` | `/review/[token]`, `/projects/[id]`, `/studio` |
| `scene_characters` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `scene_elements` | `/editor`, `/`, `/projects/[id]`, `/studio` |
| `scene_media` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `scene_state_elements` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `scene_states` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `scenes` | `/b/[token]`, `/p/[token]`, `/shared/[token]`, `/admin/brief-questions`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/crew/[id]`, `/editor`, `/lounge`, `/`, `/portfolio/manage`, `/portfolio`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/projects`, `/settings`, `/soundtrack`, `/studio`, `/welcome` |
| `schedule_versions` | `/studio` |
| `script_annotations` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `script_characters` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `script_metadata` | `/editor` |
| `script_revisions` | `/call/[id]`, `/editor`, `/soundtrack`, `/studio` |
| `script_stash` | `/editor` |
| `scripts` | `/p/[token]`, `/admin/brief-questions`, `/auth/callback`, `/auth`, `/call/[id]`, `/call`, `/crew/[id]`, `/crew`, `/editor`, `/lounge`, `/`, `/portfolio/manage`, `/portfolio`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/projects`, `/settings`, `/soundtrack`, `/studio`, `/welcome` |
| `set_log` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `sfx_assets` | `/editor`, `/settings`, `/soundtrack` |
| `shoot_days` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `shots` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `signing_requests` | `/b/[token]`, `/shared/[token]`, `/sign/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `spotify_connections` | `/auth/spotify-callback`, `/editor`, `/soundtrack` |
| `story_interviews` | `/editor` |
| `support_case_messages` | `/admin`, `/admin/support`, `/hub/help/[id]`, `/hub/help` |
| `support_cases` | `/admin`, `/admin/support`, `/hub/help/[id]`, `/hub/help` |
| `tax_profiles` | `/studio` |
| `timeline_items` | `/b/[token]`, `/p/[token]`, `/shared/[token]`, `/admin/analytics`, `/admin/audit-logs`, `/admin/brief-questions`, `/admin/channel-presets`, `/admin/crafts`, `/admin/errors`, `/admin/formats`, `/admin/hub`, `/admin`, `/admin/path`, `/admin/reports`, `/admin/support`, `/admin/users`, `/auth/callback`, `/auth`, `/auth/spotify-callback`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/crew/[id]`, `/crew`, `/editor`, `/hub/[id]`, `/hub/help/[id]`, `/hub/help`, `/jobs/[id]`, `/jobs`, `/lounge`, `/`, `/portfolio/manage`, `/portfolio`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/projects`, `/settings`, `/soundtrack`, `/studio`, `/welcome` |
| `timesheets` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/projects`, `/settings`, `/soundtrack`, `/studio`, `/welcome` |
| `transcript_lines` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `unavailability` | `/profile`, `/studio` |
| `vendors` | `/b/[token]`, `/shared/[token]`, `/call/[id]`, `/call`, `/cast/[token]`, `/cast`, `/editor`, `/lounge`, `/`, `/profile`, `/projects/[id]`, `/projects/[id]/pitch`, `/settings`, `/soundtrack`, `/studio` |
| `worlds` | `/projects/[id]/world`, `/studio` |
| `writing_days` | `/editor` |

## Database functions

| Function | Use |
|---|---|
| `accept_casting_tape` | called from a route |
| `account_deletion_plan` | called from a route |
| `ack_call_sheet` | called from a route |
| `add_review_comment` | called from a route |
| `add_script_annotation` | called from a route |
| `admin_case_study_projects` | called from a route |
| `admin_close_job` | called from a route |
| `admin_count_brief_answers` | called from a route |
| `admin_hide_content` | internal (policies, triggers, other functions) |
| `admin_hide_message` | internal (policies, triggers, other functions) |
| `admin_list_users` | called from a route |
| `admin_moderate_report` | internal (policies, triggers, other functions) |
| `admin_move_brief_question` | called from a route |
| `admin_platform_analytics` | called from a route |
| `admin_remove_brief_option` | called from a route |
| `admin_remove_brief_question` | called from a route |
| `admin_report_target` | internal (policies, triggers, other functions) |
| `admin_reported_item` | called from a route |
| `admin_reported_message` | called from a route |
| `admin_set_suspended` | called from a route |
| `advance_phase` | called from a route |
| `append_to_script` | called from a route |
| `breakdown_memory` | called from a route |
| `calendar_feed` | called from a route |
| `can_manage_channel` | called from a route |
| `can_post_channel` | called from a route |
| `decide_review` | called from a route |
| `decline_signing` | called from a route |
| `delete_my_account` | called from a route |
| `edit_message` | called from a route |
| `get_casting_tape_request` | called from a route |
| `get_my_account` | called from a route |
| `get_my_portfolio_page` | called from a route |
| `get_my_ui_prefs` | called from a route |
| `get_my_writing_prefs` | called from a route |
| `get_person_credits` | called from a route |
| `get_platform_stats` | called from a route |
| `get_portfolio_page` | called from a route |
| `get_press_kit` | called from a route |
| `get_public_showcase` | called from a route |
| `get_published_media` | called from a route |
| `get_recent_work` | called from a route |
| `get_review` | called from a route |
| `get_shared_board` | called from a route |
| `get_shared_lookbook` | called from a route |
| `get_shared_portfolio` | called from a route |
| `get_shared_project` | called from a route |
| `get_shared_project_id` | called from a route |
| `get_shared_script` | called from a route |
| `get_signing` | called from a route |
| `handle_new_user` | internal (policies, triggers, other functions) |
| `has_discord_webhook` | called from a route |
| `hub_case_study_project` | called from a route |
| `issue_call_sheet` | called from a route |
| `list_public_portfolios` | called from a route |
| `log_password_breach` | called from a route |
| `log_writing` | called from a route |
| `lounge_unread` | called from a route |
| `mark_lounge_read` | called from a route |
| `move_shoot_day` | called from a route |
| `my_capabilities` | called from a route |
| `my_crew_invitations` | called from a route |
| `my_record_kinds` | called from a route |
| `patch_project_settings` | called from a route |
| `pin_message` | called from a route |
| `post_step_blockers` | internal (policies, triggers, other functions) |
| `project_availability` | called from a route |
| `project_context` | called from a route |
| `project_progress` | called from a route |
| `project_state` | called from a route |
| `projects_over_budget` | called from a route |
| `projects_progress` | called from a route |
| `reading_memory_for_user` | called from a route |
| `report_client_error` | called from a route |
| `request_capability` | called from a route |
| `respond_to_application` | called from a route |
| `respond_to_crew_invitation` | called from a route |
| `restore_draft_version` | called from a route |
| `rls_auto_enable` | internal (policies, triggers, other functions) |
| `search_lounge` | called from a route |
| `search_suite` | called (outside a route graph) |
| `send_call_sheet_reminders` | internal (policies, triggers, other functions) |
| `set_arc_positions` | called from a route |
| `set_my_ui_prefs` | called from a route |
| `set_paper_edit` | called from a route |
| `set_user_admin` | called from a route |
| `sign_document` | called from a route |
| `submit_casting_tape` | called from a route |
| `sync_script_scenes` | called from a route |
| `tag_scene_element` | called from a route |
| `toggle_message_reaction` | called from a route |
| `transfer_project` | called from a route |
| `update_updated_at` | internal (policies, triggers, other functions) |
| `update_updated_at_column` | internal (policies, triggers, other functions) |
| `void_signing` | called from a route |

## e2e specs → routes

| Spec | Opens |
|---|---|
| `accessibility.spec.ts` | `/`, `/admin`, `/admin/analytics`, `/admin/audit-logs`, `/admin/channel-presets`, `/admin/crafts`, `/admin/formats`, `/admin/reports`, `/admin/users`, `/auth`, `/crew`, `/crew/*`, `/does-not-exist`, `/editor`, `/jobs`, `/jobs/*`, `/lounge`, `/p/*`, `/portfolio`, `/portfolio/manage`, `/profile`, `/projects`, `/projects/*`, `/projects/*/pitch`, `/settings`, `/shared/*`, `/showcase`, `/soundtrack`, `/studio`, `/welcome` |
| `account-deletion.spec.ts` | `/`, `/settings` |
| `ad-export.spec.ts` | `/studio` |
| `admin-actions.spec.ts` | `/admin`, `/admin/analytics`, `/admin/audit-logs`, `/admin/brief-questions`, `/admin/channel-presets`, `/admin/crafts`, `/admin/errors`, `/admin/formats`, `/admin/hub`, `/admin/reports`, `/admin/support`, `/admin/users`, `/community`, `/settings`, `/somewhere` |
| `admin-channel-presets.spec.ts` | `/admin/channel-presets` |
| `admin-crafts.spec.ts` | `/admin/crafts` |
| `admin-formats.spec.ts` | `/admin/formats` |
| `admin-path.spec.ts` | `/admin/path`, `/projects/*` |
| `admin-support-analytics.spec.ts` | `/admin`, `/admin/analytics`, `/admin/support`, `/hub/help`, `/hub/help/*` |
| `admin-sweep.spec.ts` | `/admin`, `/admin/analytics`, `/admin/audit-logs`, `/admin/brief-questions`, `/admin/channel-presets`, `/admin/crafts`, `/admin/errors`, `/admin/formats`, `/admin/hub`, `/admin/reports`, `/admin/support`, `/admin/users` |
| `announcements.spec.ts` | `/lounge`, `/projects/*` |
| `approve-and-lock.spec.ts` | `/studio` |
| `ask-in-place.spec.ts` | `/studio`, `/tmp/ask-after.png`, `/tmp/ask-before.png` |
| `auth-journey.spec.ts` | `/auth`, `/community`, `/crew`, `/editor`, `/hub`, `/jobs`, `/lounge`, `/portfolio`, `/profile`, `/projects`, `/settings`, `/soundtrack`, `/studio`, `/welcome` |
| `auth-validation.spec.ts` | `/auth` |
| `availability.spec.ts` | `/profile`, `/studio` |
| `beat-to-script.spec.ts` | `/editor`, `/rest/v1/scripts`, `/studio` |
| `board-pins-access.spec.ts` | `/studio` |
| `board-share.spec.ts` | `/studio` |
| `board-slideshow.spec.ts` | `/`, `/b/*`, `/studio` |
| `brain-why.spec.ts` | `/`, `/tmp/brain-why.png` |
| `breakdown-categories-phone.spec.ts` | `/studio` |
| `breakdown-cost.spec.ts` | `/studio` |
| `breakdown-doubt.spec.ts` | `/studio` |
| `breakdown-noticed.spec.ts` | `/editor` |
| `breakdown.spec.ts` | `/editor`, `/studio` |
| `brief.spec.ts` | `/jobs`, `/lounge`, `/projects/*` |
| `budget-excel.spec.ts` | `/studio` |
| `budget-fringes.spec.ts` | `/studio` |
| `budget-lines.spec.ts` | `/projects/*`, `/studio` |
| `budget-template.spec.ts` | `/studio` |
| `call-sheet-safety.spec.ts` | `/call/*`, `/studio` |
| `call-sheets.spec.ts` | `/call/*`, `/studio` |
| `cash-flow.spec.ts` | `/studio`, `/tmp/pw-out/cash-flow-desktop.png`, `/tmp/pw-out/cash-flow-phone.png` |
| `casting-by-character.spec.ts` | `/studio` |
| `casting-candidates.spec.ts` | `/studio` |
| `casting-photos-audition.spec.ts` | `/studio` |
| `casting-tape-requests.spec.ts` | `/auth`, `/cast`, `/studio` |
| `change-impact.spec.ts` | `/studio` |
| `character-cards.spec.ts` | `/studio`, `/tmp/pw-out/character-cards-1400.png` |
| `character-insights.spec.ts` | `/editor`, `/studio`, `/tmp/pw-out/insights-1400.png`, `/tmp/pw-out/insights-390.png` |
| `character-look-undo.spec.ts` | `/studio` |
| `character-rename.spec.ts` | `/editor` |
| `community-page.spec.ts` | `/auth`, `/community`, `/hub`, `/today` |
| `community-personas.spec.ts` | `/community`, `/lounge` |
| `community-phone.spec.ts` | `/community` |
| `community.spec.ts` | `/lounge` |
| `compare-versions.spec.ts` | `/editor` |
| `continuity.spec.ts` | `/studio` |
| `coverage.spec.ts` | `/studio` |
| `credit-request.spec.ts` | `/shared/*`, `/studio` |
| `credits.spec.ts` | `/crew/*`, `/shared/*` |
| `crew-craft.spec.ts` | `/studio` |
| `crew-invitations.spec.ts` | `/community` |
| `crew-records.spec.ts` | `/studio` |
| `cut-notes.spec.ts` | `/editor`, `/studio` |
| `daylight.spec.ts` | `/studio` |
| `director-day.spec.ts` | `/community` |
| `document-card.spec.ts` | `/studio` |
| `documents.spec.ts` | `/studio` |
| `doubt-override.spec.ts` | `/editor`, `/studio` |
| `editor-caret-after-edit.spec.ts` | `/editor`, `/studio` |
| `editor-cowriting.spec.ts` | `/editor`, `/studio` |
| `editor-find-cast.spec.ts` | `/editor`, `/studio` |
| `editor-gutter.spec.ts` | `/editor`, `/studio` |
| `editor-highland-import.spec.ts` | `/editor` |
| `editor-keyboard-reorder.spec.ts` | `/editor`, `/studio` |
| `editor-multicursor.spec.ts` | `/editor` |
| `editor-offline-merge.spec.ts` | `/community`, `/editor`, `/studio` |
| `editor-package.spec.ts` | `/studio` |
| `editor-project-script.spec.ts` | `/editor`, `/rest/v1/scripts`, `/studio` |
| `editor-safety-net.spec.ts` | `/editor`, `/studio` |
| `editor-script-picker.spec.ts` | `/editor`, `/studio` |
| `editor-snippets.spec.ts` | `/editor` |
| `editor-undo.spec.ts` | `/editor`, `/studio` |
| `emphasis.spec.ts` | `/editor` |
| `errors.spec.ts` | `/`, `/admin/errors` |
| `fdx-export.spec.ts` | `/editor` |
| `finishing-path.spec.ts` | `/projects/*`, `/studio` |
| `format-publish.spec.ts` | `/editor` |
| `free-project.spec.ts` | `/projects`, `/projects/*`, `/studio` |
| `global-chords.spec.ts` | `/community`, `/editor`, `/split` |
| `grant-request.spec.ts` | `/studio` |
| `guides.spec.ts` | `/projects/*` |
| `hide-message.spec.ts` | `/admin/reports`, `/lounge` |
| `hiring.spec.ts` | `/jobs`, `/jobs/*`, `/studio` |
| `home-music.spec.ts` | `/community` |
| `home-page-crash.spec.ts` | `/` |
| `home-routing.spec.ts` | `/`, `/community`, `/hub`, `/today` |
| `install.spec.ts` | `/auth`, `/community` |
| `island-activity.spec.ts` | `/editor`, `/studio` |
| `island-back-popovers.spec.ts` | `/lounge`, `/projects`, `/projects/*`, `/studio` |
| `island-call.spec.ts` | `/lounge` |
| `island-compact-dock.spec.ts` | `/community` |
| `island-one-popover.spec.ts` | `/projects` |
| `island-onset-clock.spec.ts` | `/studio`, `/today` |
| `island-projects-keys.spec.ts` | `/community` |
| `island-recording.spec.ts` | `/community` |
| `island-upload.spec.ts` | `/studio` |
| `island.spec.ts` | `/`, `/auth`, `/community`, `/lounge`, `/projects`, `/settings` |
| `journey-idea-to-delivery.spec.ts` | `/projects/*`, `/studio` |
| `keep-offline.spec.ts` | `/editor`, `/projects/*` |
| `keyboard-audit.spec.ts` | `/`, `/admin`, `/auth`, `/crew`, `/editor`, `/jobs`, `/jobs/*`, `/lounge`, `/portfolio`, `/profile`, `/projects`, `/projects/*`, `/settings`, `/shared/*`, `/showcase`, `/soundtrack`, `/studio`, `/welcome` |
| `layout.spec.ts` | `/community`, `/crew`, `/editor`, `/jobs`, `/lounge`, `/projects`, `/projects/*`, `/studio` |
| `legal.spec.ts` | `/`, `/auth`, `/privacy`, `/terms` |
| `location-rename.spec.ts` | `/studio` |
| `locations.spec.ts` | `/studio` |
| `login-smoke.spec.ts` | `/auth`, `/projects` |
| `looks-day.spec.ts` | `/community` |
| `lounge.spec.ts` | `/lounge` |
| `margin-note-card.spec.ts` | `/editor`, `/studio` |
| `margin-note-undo.spec.ts` | `/editor` |
| `mobile.spec.ts` | `/community`, `/crew`, `/editor`, `/jobs`, `/lounge`, `/projects`, `/projects/*`, `/settings`, `/studio` |
| `money.spec.ts` | `/studio` |
| `mood-boards.spec.ts` | `/studio` |
| `notes-overview.spec.ts` | `/studio` |
| `notes-studio.spec.ts` | `/projects`, `/studio` |
| `notes.spec.ts` | `/editor`, `/studio` |
| `on-set.spec.ts` | `/studio` |
| `onboarding.spec.ts` | `/editor`, `/jobs`, `/projects`, `/welcome` |
| `onset-day-path.spec.ts` | `/studio` |
| `onset-offline.spec.ts` | `/studio` |
| `onset-phone.spec.ts` | `/studio` |
| `page-errors.spec.ts` | `/`, `/crew`, `/editor`, `/jobs`, `/lounge`, `/portfolio`, `/profile`, `/projects`, `/projects/*`, `/settings`, `/soundtrack`, `/split`, `/studio` |
| `password-recovery.spec.ts` | `/auth`, `/auth/reset` |
| `performer-calls.spec.ts` | `/call`, `/studio` |
| `phase-lock.spec.ts` | `/studio`, `/tmp/phase-lock.png` |
| `phases.spec.ts` | `/editor`, `/projects/*`, `/settings`, `/studio` |
| `phone-core-surfaces.spec.ts` | `/editor`, `/hub`, `/lounge`, `/projects`, `/projects/*`, `/settings`, `/studio`, `/today` |
| `phone-dialogs.spec.ts` | `/studio` |
| `phone-editor.spec.ts` | `/editor` |
| `phone-keyboard.spec.ts` | `/lounge`, `/settings` |
| `phone-sheet.spec.ts` | `/editor`, `/projects` |
| `portfolio-page.spec.ts` | `/crew/*`, `/p/*`, `/portfolio`, `/portfolio/manage`, `/portfolios`, `/shared/*`, `/u/*`, `/u/*$` |
| `previous-draft.spec.ts` | `/editor`, `/studio` |
| `production-from-script.spec.ts` | `/editor`, `/studio` |
| `production-tools-open.spec.ts` | `/editor`, `/studio` |
| `project-manager.spec.ts` | `/projects/*`, `/projects/*/pitch`, `/studio` |
| `projects-keyboard-phase.spec.ts` | `/projects` |
| `push.spec.ts` | `/api/push/dispatch`, `/call/abc` |
| `quiet-hours.spec.ts` | `/settings` |
| `readiness-day-date.spec.ts` | `/studio` |
| `readiness.spec.ts` | `/studio` |
| `reading-corrections.spec.ts` | `/editor`, `/studio` |
| `real-data.spec.ts` | `/`, `/studio` |
| `records-links.spec.ts` | `/studio` |
| `reports.spec.ts` | `/admin/reports`, `/jobs`, `/jobs/*` |
| `review-audiences.spec.ts` | `/review/*` |
| `review-draft-undo.spec.ts` | `/studio` |
| `role-scoped-money.spec.ts` | `/studio` |
| `route-smoke.spec.ts` | `/`, `/auth`, `/crew`, `/editor`, `/jobs`, `/lounge`, `/portfolio`, `/projects`, `/settings`, `/showcase`, `/studio`, `/this-path-does-not-exist` |
| `scene-cost.spec.ts` | `/studio` |
| `scene-numbers-held.spec.ts` | `/studio` |
| `scene-numbers-lock.spec.ts` | `/editor` |
| `schedule-versions.spec.ts` | `/studio` |
| `script-branches.spec.ts` | `/editor` |
| `script-formats.spec.ts` | `/community`, `/studio` |
| `script-knowledge.spec.ts` | `/editor`, `/studio` |
| `script-share.spec.ts` | `/editor` |
| `script-supervisor.spec.ts` | `/studio` |
| `search.spec.ts` | `/editor\\`, `/projects`, `/studio` |
| `share-pages.spec.ts` | `/m/*`, `/m/not-a-uuid`, `/p/*`, `/p/not-a-real-token` |
| `shortcut-search.spec.ts` | `/community` |
| `shot-designer.spec.ts` | `/studio` |
| `sound-phone.spec.ts` | `/editor`, `/soundtrack` |
| `split.spec.ts` | `/auth`, `/editor`, `/p/not-a-token`, `/projects/*`, `/split`, `/studio` |
| `spotify-connect.spec.ts` | `/soundtrack` |
| `story-interview.spec.ts` | `/editor`, `/studio` |
| `storyboard-marks.spec.ts` | `/studio` |
| `stripboard-move-day.spec.ts` | `/studio` |
| `studio-find-presence.spec.ts` | `/studio` |
| `studio-ia.spec.ts` | `/studio` |
| `studio-journey.spec.ts` | `/editor`, `/studio` |
| `studio-undo-media.spec.ts` | `/studio` |
| `studio-undo.spec.ts` | `/studio` |
| `suite-priors.spec.ts` | `/editor`, `/studio` |
| `suspend-user.spec.ts` | `/admin/audit-logs`, `/admin/users`, `/auth`, `/crew/*` |
| `table-read.spec.ts` | `/editor`, `/projects/*` |
| `task-card.spec.ts` | `/projects/*` |
| `task-edit.spec.ts` | `/projects/*` |
| `task-mention-person.spec.ts` | `/projects/*`, `/u/*` |
| `theme-default.spec.ts` | `/auth` |
| `themes.spec.ts` | `/projects`, `/projects/*`, `/settings` |
| `today-owner.spec.ts` | `/community` |
| `tool-find-presence.spec.ts` | `/studio` |
| `transcripts.spec.ts` | `/studio` |
| `view-as-role.spec.ts` | `/projects/*`, `/studio` |
| `view-as.spec.ts` | `/projects/*` |
| `voice-full-room.spec.ts` | `/lounge` |
| `voice-two-people.spec.ts` | `/lounge` |
| `world-locations.spec.ts` | `/editor\\`, `/studio`, `/tmp/pw-out-world/world-1400.png`, `/tmp/pw-out-world/world-390.png` |
| `writing-loop.spec.ts` | `/editor` |
| `your-data.spec.ts` | `/crew`, `/profile`, `/settings` |
| `your-workflow.spec.ts` | `/studio` |
