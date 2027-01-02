# Routing & Surface Map — The Cavern

> Direction, rulings and the build queue: [CANON.md](CANON.md). This file is the reference for how its system works.

Every route in the app, how it's gated, which module owns it, and the key
libs/components behind it. Auth gating is enforced in `proxy.ts` (real
`getUser()` JWT validation, **not** cookie presence).

---

## 1. Gating tiers (`proxy.ts`)

- **PUBLIC** — no auth: `/`, `/auth`, `/api/discord/*`, `/api/public/*`, plus
  everything not listed as protected/admin (this is how `/p/[token]`,
  `/s/[token]`, `/showcase` stay logged-out-accessible).
- **PROTECTED** — redirects to `/auth?redirect=<path>` if no valid session:
  `/editor`, `/lounge`, `/studio`, `/projects`, `/crew`, `/jobs`,
  `/portfolio`, `/profile`, `/settings`, `/soundtrack`, `/cavern`, `/split`, `/welcome`,
  `/today`, `/call`, `/cast`, `/hub`.
- **ADMIN** — protected **and** server-verifies `profiles.is_admin`; non-admins
  redirect to `/`: `/admin/*`.

> Public routes still enforce data boundaries through **RLS**, not middleware.
> `/s/[token]` and `/p/[token]` only work because `anon` has a narrow SELECT
> policy gated on `shared = true` / `is_public`. Never widen those without
> persona-testing Riley (see `database-and-security.md`).

---

### Feature flags (`lib/flags.ts`, ADR 0007)

Before any tier, `proxy.ts` asks `routeGate(path, flagEnv())`: a path listed in
a flag's `routes` that is off in this environment returns the app's 404 (API
paths: JSON 404) — it doesn't exist, it doesn't redirect. A flag set to
`production: 'admins'` makes the proxy look up the caller (`get_my_account`,
the same check `/admin` uses) only on that flag's paths; anyone else gets the
404. In components, `<Flag name>` / `useFlag(name)` (`components/Flag.tsx`)
hide nav, ⌘K and island entries. Environment: `VERCEL_ENV` /
`NEXT_PUBLIC_VERCEL_ENV` (`production`, `preview`); anything else is `local`.

## 2. Page routes

| Route | Tier | Module | Key files |
|---|---|---|---|
| `/` | public | Landing — **the front page**, for everyone, signed in or out; never redirects (shared links and previews stay the same). Signed in, its button reads "Open Community". Reached from the shell by **Front page** (taskbar beside Profile / Settings, the phone's More sheet, the command palette) | `app/(suite)/page.tsx`, `components/PhotoScatter` |
| `/auth` | public | Auth | `app/(suite)/auth/page.tsx`, `lib/account/password-strength.ts` |
| `/auth/reset` | public | Auth | `app/(suite)/auth/reset` — the password-reset landing (the link in the reset email) |
| `/auth/callback` | public | Auth | OAuth code exchange (sign-in and Settings › Sign-in methods' connect); a provider's or the exchange's error goes back to `/auth?oauth_error=` (or to Settings when still signed in), said plainly (`lib/auth/oauth.ts`) |
| `/auth/spotify-callback` | protected* | Sound | `lib/spotify/*`, `SpotifyContext`; lands on Library § Sound, Find room (`&sound=search`) |
| `/community` | protected | (redirect) | old home address: a real redirect to `/` in `proxy.ts`, query kept |
| `/today` | protected | Today | `app/(suite)/today`, `lib/today/core.ts` — the working home on a phone (first tab), fine on a desk (dock): the coming days on set with your call and the way there (maps), your tasks by urgency (tick off here), Lounge unread by channel/person (deep links), updates, your projects with Script/Studio/Schedule jumps. Crew see issued days; the owner sees drafts too. |
| `/projects` | protected | Projects hub | `lib/supabase/projects.ts` |
| `/projects/[id]` | protected | Project hub | project dashboard; links to editor and studio |
| `/projects/[id]/drafts` | protected | Drafts | a person's drafts on a project (BACKLOG 3.88 slice 17, `components/drafts/`): yours, your agents' (read-only, Delete) and drafts shared with you when you shape the project; open one to edit or remove its changes, add one (a thing, a name, a scene's note, a Library note, a shoot day or a new date for one, a breakdown element or its status), share it, send it for review, bring it up to date, apply it or delete it; everything through `/api/v1` (`lib/drafts/api.ts`); linked from the project office and the Changes page |
| `/projects/[id]/world` | protected | (redirect) | old bare world page: a real redirect in `proxy.ts` to `/studio?project=<id>&tab=story&view=world` (`lib/os/legacy-routes.ts`); the Studio opens that project and strips `?project=` |
| `/projects/[id]/pitch` | protected | (redirect) | the pitch board moved into Library § Pitch (2026-12-12): a real redirect in `proxy.ts` to `/studio?project=<id>&tab=library&section=pitch` (`lib/os/legacy-routes.ts`) |
| `/editor` | protected | **ScriptOS** | `lib/scriptos/*`, `components/editor/*` — see `scriptos-engine.md` |
| `/studio` | protected | The Studio | `lib/supabase/studio.ts`, `breakdown.ts`, `casting.ts`, `components/canvas/*` — see `studio-and-preproduction.md` |
| `/split` | protected | Split screen | `app/(suite)/split`, `lib/split/*`, `components/split/PaneShell` — two surfaces in same-origin frames; panes hide the suite chrome (`useInPane`) and talk via the split page (`postToSplit` / `useSplitMessages`): the script's caret scene ↔ Studio. Ctrl+\\, taskbar, ⌘K. |
| `/welcome` | protected | Onboarding | `app/(suite)/welcome`, `lib/onboarding/onboarding.ts` — a new account's first stop (sign-up and first OAuth sign-in): craft, what they came for, a first project with brief answers; opens the tool for its first step. |
| `/call` | protected | My calls | `app/(suite)/call/page.tsx` — a performer's (or anyone's) list of every issued call sheet on their productions with their own call on each, upcoming first, and whether they have confirmed the version (`studio.listMyCalls`); each row opens the call sheet. Draft sheets are not listed. |
| `/call/[id]` | protected | Crew call sheet | `app/(suite)/call/[id]` — where call sheet notifications land: the viewer's own call, "Got it" (confirms the issued version), the day, scenes, everyone's calls, and for a performer **Your pages**: their scenes of the day with their own speeches marked, printable (`lib/film/my-sides.ts`, read on demand from the script); RLS-scoped to the production. |
| `/cast/[token]` | protected | Send a self-tape | `app/(suite)/cast/[token]` — a performer opens the link the casting team made for a role, signs in (the proxy returns them here), reads the role and the production's title, and pastes a link to their tape (no upload); they can replace it until the team has looked at it. Through `get_casting_tape_request` / `submit_casting_tape` only. |
| `/soundtrack` | protected | (redirect) | Sound folded into the Library (2026-12-10): a real redirect in `proxy.ts` to `/studio?tab=library&section=sound`, `?tab=X` becoming `&sound=X` (`lib/os/legacy-routes.ts`). The room itself is `components/audio/SoundRoom.tsx` under the Library header; signed out, sign-in comes first and the redirect waits |
| `/cavern` | protected | The cavern as its own page | `CavernVisualizer`, `lib/cavern/*` |
| `/hub`, `/hub/[id]` | protected | **Hub** | `lib/hub/posts.ts`, `components/hub/` — Misfits Cavern's newsletter: What's new and Learn, filtered by audience (everyone, developers, filmmakers, buyers, investors), pinned first, a "New" mark until opened (`hub_reads`); the taskbar's Hub icon carries an unread pip. **Where sign-in lands** (`/auth` default and the OAuth callback). Admins write at `/admin/hub`. **Status** tab (flag `hub_status`): incidents — severity, running updates (`hub_incident_updates`), resolve; `components/hub/IncidentBanner.tsx` in the `(suite)` layout shows the most severe open one (dismissible per session, refreshed every 60 s). **Help** at `/hub/help`, `/hub/help/[id]` (flag `hub_help`, `lib/hub/support.ts`): support cases; admins answer at `/admin/support`. |
| `/lounge` | protected | **The Lounge** | `lib/supabase/channels.ts`, `messages.ts`, `lib/webrtc/voice.ts` — see `lounge-and-audio.md`. `?channel=<id>` / `?dm=<user>` open a conversation (notifications link there). |
| `/jobs`, `/jobs/[id]` | protected | Jobs board | `lib/supabase/jobs.ts` |
| `/crew`, `/crew/[id]` | protected | Crew directory | `lib/supabase/crew-management.ts`, `CrewManagementModal` |
| `/portfolio`, `/portfolio/manage` | protected | Portfolio | `lib/supabase/portfolio.ts` |
| `/profile` | protected | Profile | `lib/supabase/profiles.ts`, `stats.ts` |
| `/settings` | protected | Settings | `profiles.notification_prefs`, leaked-password toggle, data export, **Delete account** (`components/settings/DeleteAccount.tsx`, `lib/account/deletion.ts`: hand shared projects over, then delete), **Agents** behind the `agents` flag (`components/settings/AgentsSection.tsx`, `/api/v1/agents`) |
| `/showcase` | public | Showcase | public filmmaker directory |
| `/privacy`, `/terms` | public | Legal | `app/(public)/privacy`, `app/(public)/terms`, `components/legal/LegalPage`, `lib/legal/legal.ts` (operator, province, contact, effective date) — linked from the landing footer, sign-up and Settings; no dock or tab bar |
| `/u/[handle]` | **public** | A person's portfolio page | `app/(public)/u/[handle]`; private by default, RLS-gated |
| `/portfolios` | **public** | Portfolio directory | `app/(public)/portfolios`; `list_public_portfolios`, craft filter, sitemap |
| `/b/[token]` | **public** | Shared mood board | `app/(public)/b/[token]`; `get_shared_board(token)`, read-only, never cached |
| `/sign/[token]` | **public** | Signing link | `app/(public)/sign/[token]`; a person reads a document, types their name and signs, no account; `get_signing`, a withdrawn or unknown link looks the same |
| `/p/[token]` | **public** | Portfolio share | logged-out; RLS-gated on `is_public`/token |
| `/s/[token]` | **public** | Script share | logged-out; RLS-gated on `shared = true` (not on the token — BACKLOG 3.3; no control in the app sets `shared` yet) |
| `/review/[token]` | **public** | Client review | server-rendered, never indexed; `get_review` (exact token, live link); the client comments and approves / asks for changes through `add_review_comment` / `decide_review` — no account, only a typed name (`app/(public)/review/`, `lib/review/versions.ts`) |
| `/shared/[token]` | **public** | Project lookbook | server-rendered (`force-dynamic`, Open Graph metadata); `get_shared_project` / `get_shared_lookbook` / `get_press_kit` — exact token, visibility link/public |
| `/admin` | admin | Admin | dashboard |
| `/admin/users` | admin | Admin | user management |
| `/admin/analytics` | admin | Admin | `lib/supabase/stats.ts` |
| `/admin/reports` | admin | Moderation | open / resolved / dismissed reports |
| `/admin/brief-questions` | admin | Brief | the brief's questions and options |
| `/admin/channel-presets` | admin | Lounge | channel presets |
| `/admin/crafts` | admin | Crafts | the craft catalogue |
| `/admin/departments` | admin | Departments | which departments write which production record |
| `/admin/budget-templates` | admin | Budgets | the starting budgets |
| `/admin/formats` | admin | Formats | project formats |
| `/admin/audit-logs` | admin | Admin | `lib/supabase/audit.ts` |
| `/admin/errors` | admin | Admin | errors people hit, grouped (`client_errors`, reported by `lib/errors/report.ts`) |

**One home.** `/` is the home page for everyone (2026-11-18; Community and the front page were two layouts of the same things). Signed out: the 3D mark, "Enter The Cavern" and "View Work", the pipeline, the live numbers, each part of the suite, and the closing invitation. Signed in, under the same mark (a content-sized hero, one button into the active project or Projects): your day, what's new, crew open to work, the house music, and the live ticker — no sales story. The session is read first (`loggedIn` is `null` until it is known), so neither state flashes by. `/community`, `/today` and `/hub` redirect to `/` keeping their query string (the phone's share sheet lands on `/`); the installed app's `start_url`, the first tab ("Home"), sign-in and every in-app back-to-home go to `/`. The island and the taskbar call it Home; there is no separate "Front page" entry. Decisions and the state matrix: [plans/2026-11-18-one-home.md](plans/2026-11-18-one-home.md).

\* `/auth/spotify-callback` isn't in the protected list but is only reached
mid-OAuth from an authed session.

---

## 3. API routes (`app/api/`)

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/discord/notify` | POST | **Bearer access token** (401 without); derives sender from verified JWT; 403 unless caller can view the channel under RLS | posts a channel message to a Discord webhook |
| `/api/discord/test` | POST | **Bearer access token** (401 without) + rate limited | webhook connectivity test |
| `/api/references/search` | GET | — (public; IP rate limited) | reference-image search for Studio boards: Openverse, or Wikimedia Commons when Openverse refuses, fails or finds nothing; `from=` keeps paging with the source that answered |
| `/api/references/open` | GET | — (public; IP rate limited) | books (Open Library) and public-domain art (the Art Institute of Chicago) for Find › Books and Art (`lib/references/open-sources.ts`) |
| `/api/references/wiki` | GET | — (public; IP rate limited) | Wikipedia article search for Find › Wiki (`lib/references/wiki.ts`) |
| `/api/music/search` | GET | — (public; IP rate limited) | song search without Spotify: Apple's iTunes Search, then Deezer; 30-second previews (`lib/music/catalogue.ts`) |
| `/api/links` | GET | — (public; rate limited) | what a pasted link is: a YouTube/Vimeo title (oEmbed), a public Pinterest board's pins, a Wikipedia article's summary, a single pin's picture, or any page's own title, description and picture. Video, board and Wikipedia answers come from fixed provider endpoints; any other page is fetched through `lib/integrations/safe-fetch.ts` (https only, internal addresses refused before every hop, three redirects, HTML only, 512 KB) |
| `/api/references/films` | GET | — (public; IP rate limited) | film search by title, director or cinematographer, from Wikidata |
| `/api/push/dispatch` | POST | shared secret (`PUSH_DISPATCH_SECRET`) | sends queued Web Push notifications |
| `/api/time` | GET | — (public) | the server's clock in ms, so a voice room orders seats the same for everyone |
| `/api/calendar/[token]` | GET | the token is the secret | a person's calendar feed (`calendar_feed(token)`), empty for an unknown token |
| `/api/v1/projects/[pid]/events` | GET | the signed-in person's session cookie (a bearer token is 401 `tokens_not_enabled`); shapers only (403 `not_a_shaper`), outsiders 404 | the project event log (BACKLOG 3.88): feed mode `after=<cursor>` oldest first and replay-safe, page mode `before=<id>` newest first; the product API's error shape (`lib/api/errors.ts`); metered: one call from the asker's allowance after the query is checked (`take(client, pid, 'events.list')`; the MCP tool `cavern_changes_since` is `metered: true` for the same reason) |
| `/api/v1/me`, `/api/v1/projects`, `/api/v1/projects/[pid]` | GET | the session cookie, as above | who the API sees; the projects a person can open (created, or confirmed crew on a project that is not private; `archived=include`); one project's format, pack, kinds, stage on the Path, `project_state` counts and `events.can_read` (BACKLOG 3.88, slice 8). Outsiders, pending crew and crew of a private project get 404 |
| `/api/v1/projects/[pid]/entities`, `…/entities/[eid]`, `…/links`, `…/items` | GET | the session cookie, as above | the project's things (`kind`, `q`), one thing with its row (fixed columns, `lib/api/columns.ts`) and its links, the links, and the open kinds' items; a thing whose row the reader cannot select (a hidden file, a paperwork document) is left out; lists page with an opaque `cursor` and stop at 512 KB |
| `/api/v1/projects/[pid]/scripts`, `…/scripts/[sid]`, `…/scenes`, `…/library`, `…/library/[mid]`, `…/breakdown`, `…/schedule/days`, `…/schedule/days/[n]`, `…/budget` | GET | the session cookie, as above | the tool reads (BACKLOG 3.88, slice 8b): scripts, one script with its text and a SHA-256 `revision` (413 over 512 KB), scenes in order with their characters (`from`, `to`, `script`), the Library and one item with a five-minute signed link to its file, the breakdown without costs (`scene`), the shoot days in order (up to 400, since slice 17), one shoot day's scenes, places and call without emergency contacts, and the budget by category and currency (403 `missing_capability` without `budget.read`) |
| `/api/v1/projects/[pid]/intake` | POST, GET | the signed-in person's session cookie (a bearer token is 401 `tokens_not_enabled`); a project they cannot open is 404 | a person's own intake (BACKLOG 3.87 + 3.88, slice 2c): POST keeps up to 50 links or notes once each (`added`, `repeats`, `too_long`, `skipped` by index; replay-safe; 500 a day, all or nothing), GET lists them newest first (`view`, `state`, `limit`, `cursor`; 512 KB a page; `view=sparks` leaves out Capture's rows and reads a promoted item whose thing is gone as kept); metered (`lib/api/meter.ts`) |
| `/api/v1/projects/[pid]/intake/[id]` | PATCH, DELETE | as above | PATCH dismisses one of the caller's own items or restores it to kept (`{ state }`; the same state writes nothing; a thing still in the project cannot be restored from here); DELETE takes one back: 204, or 404 for anything else (never theirs, never there, already gone); metered |
| `/api/v1/projects/[pid]/intake/[id]/unfurl` | POST | the signed-in person's session cookie (as above); only their own intake row (RLS), 404 otherwise; a note is 400 `not_a_link` | a kept link's title, site, picture and kind, fetched once through `lib/integrations/link-details` and `safe-fetch` (8 s budget) and stored in `intake_items.meta`; a done or failed unfurl is answered from the row (`cached: true`), never fetched again; writes no event (BACKLOG 3.88 slice 6); metered as one call and one write |
| `/api/v1/projects/[pid]/intake/[id]/promote` | POST | the signed-in person's session cookie (as above); never an agent (`people_only`); only their own intake row on a project they can open, 404 otherwise | moves a kept item into the project (`{ as: 'spark' \| 'reference' \| 'note', label? }`): a project item of the `spark` kind, a Library link (links only, else 400 `not_a_link`) or a Library note, then marks the item promoted; a second press finds what the first made and writes nothing new (`created: false`); `truncated` when the project's copy keeps only the first part; the insert is logged as the person with the screen's `x-cavern-surface` and this request's id (BACKLOG 3.88 slice 5); metered as one call and two writes |
| `/api/v1/projects/[pid]/provenance/[eid]` | GET | the session cookie, as above; a thing the reader cannot see is 404 | where a thing came from: the `derived_from`, `informed_by`, `constrained_by` and `released_as` links around it, both ways, `depth` 1 to 6 (default 3), at most 200 nodes (`truncated`), each node with its tier (`lib/core/provenance.ts`) and only nodes the reader may see (a hidden file, a brand rule for plain crew and an ad reference are left out); `kept_from` is the reader's own kept item that became it, or null (BACKLOG 3.88 slice 5); metered as one call |
| `/api/v1/agents`, `…/agents/[aid]/revoke`, `…/agents/[aid]/grants` | GET, POST; POST; PUT, DELETE | the signed-in person's session cookie; never an agent (`403 people_only`); the `agents` flag (proxy and handler) | a person's own agents (BACKLOG 3.88 slice 10b, `lib/api/handlers/agents.ts`): GET lists them (live, expired and revoked) with their grants and every scope's label, capability and shapers-only mark (`lib/api/agent-scopes.ts`, a mirror of `internal.api_scopes`); POST `{ name, kind: 'mcp' \| 'api', days? }` (1 to 90, 30) makes one and answers `201 { id, prefix, expires_at, token }`, the only time the token is shown (only its SHA-256 is stored; the eleventh live agent is `409 agent_limit`); revoke is 204, also when already revoked, 404 for someone else's; PUT grants `{ project_id, scope, apply_mode? }` answers the agent's grants on that project (`403 agents_off`, `needs_shaping`, `missing_capability`, `direct_needs_owner`; `400 unknown_scope`); DELETE `?project=&scope=` takes one back (204, the agent's owner or the project's creator); metered |
| `/api/v1/projects/[pid]/agents`, `…/agents/policy` | GET; PUT | as above; the project's creator only, 404 for anyone else; the `agents` flag in the handler (the path shares the projects prefix) | every agent granted onto the project (`project_agents`) and the policy `{ policy: 'members' \| 'owner' \| 'off', is_default }`; PUT `{ policy }` writes `settings.agents` through `patch_project_settings` (anything else 400 `bad_policy`); metered |
| `/api/v1/projects/[pid]/sandboxes`, `/api/v1/sandboxes/[sid]`, `…/versions`, `…/changes`, `…/changes/[cid]`, `…/share`, `…/submit`, `…/decide`, `…/abandon`, `…/rebase`, `/api/v1/projects/[pid]/changes` | GET, POST; GET; POST; PUT; DELETE; POST ×5; POST | the session cookie, or an agent token once tokens are on (`items.read` to read, `items.write` to open, stage and submit); share, decide and the quick change are people only (`403 people_only`); a sandbox the caller cannot see is 404 | staged changes (BACKLOG 3.88 slice 12, `lib/api/handlers/sandboxes.ts`): list (`state`) with each sandbox's change counts, open `{ name, tools? }` (201), one sandbox with its changes (base values held back for row-scoped tables), the current versions of rows, stage up to 100 changes (`413` over), unstage (204), share, submit `{ mode: 'review' \| 'apply' }` (an agent without `direct` gets `422 unprocessable`), decide `{ decision, note? }` for people who shape the project, abandon, rebase (the owner, while open: a change whose row moved only in other columns moves its read forward, a clash only in a thing's fields is merged key by key (`merged`), a real conflict is marked and returned with its values, nothing applied; `20270102031500`); a conflict is `409` with the conflicts; `POST …/changes` opens, stages and applies in one call and gives the sandbox up if anything is refused or conflicts; a sandbox route checks an agent's grant on the sandbox's project first; metered, writes by the rows applied |
| `/api/v1/projects/[pid]/registry` | GET | the session cookie, or an agent token once tokens are on (`project.read`) | what the caller may change through a sandbox here (3.88 slice 14b, `lib/api/handlers/registry.ts`): the registry's tables with their tool, ops, review rule and the columns that can be written; for an agent only the tools its write grants on this project cover, and no table a person must always review is hidden; metered; an outsider gets 404 |
| `/api/mcp` | POST; GET and DELETE 405 | an agent's bearer token only (`401` JSON-RPC `-32001` without one); an `Origin` from another site is 403; 404 where the `agents` flag cannot be on | the MCP server (BACKLOG 3.88 slice 13, `lib/mcp/`): stateless Streamable HTTP, `initialize`, `ping`, `tools/list`, `tools/call`; each tool calls its `/api/v1` route's handler with the same scope, grant check and meter; a batch only on protocol `2025-03-26` |
| `/m/[id]` | GET | — (public) | stable permalink to a published file: `get_published_media`, then a 302 to a short-lived signed URL (`no-store`) |

`/api/discord/notify` uses `SUPABASE_SERVICE_ROLE_KEY` server-side to read
`discord_integrations.webhook_url` (no client-readable RLS by design). Both
Discord routes construct their clients lazily *inside* the handler and return a
clean 500 when env vars are missing, so `next build` never needs a runtime
secret. The stored webhook URL is re-validated before every fetch (SSRF guard).

---

## 4. Global providers (`app/layout.tsx`)

Mounted for the whole app, in order (`app/layout.tsx`):
`ToastProvider` → `ConfirmProvider` → `OSProvider` → `PresenceProvider` →
`PillProvider` → `SpotifyProvider`.

- **ToastProvider / ConfirmProvider** — the only sanctioned feedback +
  confirmation surfaces (`useToast()`, `useConfirm()`; never native dialogs).
- **OSProvider** (`lib/os/OSProvider.tsx`) — boots the core state backbone
  (`bootOS`): identity, active project, permissions, and the project-scoped
  realtime channel. `AuthContext` / `ProjectContext` were deleted, not shimmed.
- **PresenceProvider** — realtime presence (avatars, typing, voice rings).
- **PillProvider** — ScriptOS stage/pill UI state.
- **SpotifyProvider** — Sound widget state.

Chrome lives in two places, and nothing else mounts itself globally:
- `components/shell/ClientShell.tsx` (root layout) renders `CustomCursor`,
  `CommandPalette` (⌘K), `ShortcutsOverlay`, `ThemeInitializer`,
  `EcosystemTaskbar` (the island — see below; embeds `NotificationBell`) and
  `MobileTabBar`. CSS decides which navigation shows: at ≤760px the island
  (`.mc-dock`) is hidden and the tab bar shows — Today · Projects · Capture ·
  Lounge (unread badge) · More (a sheet with Search, every tool, the active
  project, and the page's island actions as "On this page"). The tab bar
  hides on the editor (full-screen writing), split, auth and public pages, and
  slides away while a field has focus (the keyboard needs the room).
- **The island** (`components/shell/EcosystemTaskbar.tsx`, `components/island/island.module.css`,
  `lib/island/*`): one floating surface at the foot of the screen whose shape
  follows what the person is doing (`lib/island/mode.ts`, unit-tested) —
  `rest` (a pill: where you are + the page's lead number), `context` (the
  controls of the page zone under the pointer, `usePillZone`), `live` (an
  `emit()` event), `open` (pointer/focus on it, a menu of its open, or pinned by
  pressing it: the suite strip above, the page's numbers and controls beside the
  dot), `caps` (Caps Lock: the same deck held open with a key on every control —
  1–6 apps, Q–I controls, ~ search/find, \ split, P project, Esc puts it away) and
  `dot` (typing in a field), and `activity` (something running is held: the offline queue, a writing sprint, a voice call, the music that is playing; `lib/island/activities.ts`). The mode is on `nav[data-island]`. A page describes
  itself with `usePillStage(descriptor)` (title, fields, toggles, actions;
  republished whenever what it shows changes — no deps list); a page that
  doesn't still gets a name and next places from `lib/island/routes.ts` — add a
  route there when adding a page. Its size is a per-device
  setting (Settings › Island size, `lib/island/scale.ts`, CSS `--island-scale`).
  It overlays: `--taskbar-height` is its resting
  footprint only (64px at 1×, 0 on phones and chrome-less routes) and never changes as
  it opens. Scrolling pages pad their end by it; full-height pages (Lounge,
  editor) pad only the centre column it floats over, so side panels reach the
  foot of the screen.
- **Layers** (`--z-modal` in `app/globals.css`): island 9999 / phone tab bar
  10000 < full-screen dialogs `var(--z-modal)` 99990 < toast 99997 < confirm
  99998 < cursor 99999 < command palette / diff 100000. A full-screen dialog
  uses `zIndex: 'var(--z-modal)'`, fits the screen (`maxHeight: '100%'`,
  `overflowY: 'auto'`, padded scrim) and, if it is rendered inside a page layer
  with its own stacking context (Studio's content, a project's body, a sliding
  sidebar), is portalled to `document.body`.
- Pocket (`components/mobile/Capture.tsx`, `Continue.tsx`, `lib/pocket/*`),
  also from `ClientShell`: `OutboxFlusher` sends captures kept on the device
  (IndexedDB) when online / back in front; `PlaceTracker` saves the last
  resumable place per device kind to `ui_prefs.places`; `ContinueOffer`
  offers the other device's place (a card on Today, a note on the first page
  of a visit elsewhere). `/today?capture=1` (home-screen shortcut) and
  `/today?url=|text=|title=` (the manifest's `share_target`) open Capture.
  A voice memo records in the suite's one recorder (`lib/pocket/recorder.ts`,
  not in the sheet): it keeps going when Capture closes or the page changes,
  holds the island ("Recording", a clock, Stop) on the dock and the phone's
  pill, and Stop there opens Capture (`mc:capture-open`), which takes the
  finished memo into the chosen project. The pill shows only work that must
  not be lost (priority ≥ 60: a call, a recording, an upload).
- Phones, suite-wide (`app/globals.css`): no sideways scroll, fields at 16px
  (no iOS zoom), room for the tab bar and the home indicator
  (`viewport-fit=cover`, `env(safe-area-inset-*)`), `.mc-phone-only` /
  `.mc-hide-phone` helpers; controls sized for touch under
  `(pointer: coarse)`. `e2e/mobile.spec.ts` guards it.
- The landing page (`app/(suite)/page.tsx`) additionally renders `Navigation`.
- `GrainOverlay` is rendered per-page, not globally.

---

## 5. Data-access layer

The rule: every table has a typed module in `lib/supabase/*.ts` (or a domain
module — `lib/studio/api.ts`, `lib/breakdown`, `lib/brief`, …), typed
against `lib/supabase/database.types.ts` (generated: `npm run db:types`).
**The code is partway there**: 30 files in `app/` and `components/` still
call `supabase.from()` directly (BACKLOG 3.2). New queries go in `lib/`. See
`conventions.md`.

## Headers, crawlers and scanners

`next.config.js` sends the same security headers on every response
(`lib/security/headers.test.ts` checks them): `Strict-Transport-Security`
(two years), `X-Content-Type-Options: nosniff`, `Referrer-Policy:
strict-origin-when-cross-origin`, a `Permissions-Policy` that turns off what the
suite never uses (payment, USB, serial, HID, Bluetooth, topics; camera,
microphone, location and fullscreen stay usable for voice rooms, capture and
embeds), no `X-Powered-By`, and a `Content-Security-Policy` of `base-uri 'self';
object-src 'none'; form-action 'self'`. Every page except the public share pages
(`/p`, `/s`, `/shared`) and media permalinks (`/m`) adds `frame-ancestors 'self'`
and `X-Frame-Options: SAMEORIGIN`: only the split screen may frame the app;
nobody else can (clickjacking).

**Scripts, frames and workers are enforced** (`enforcedScriptPolicy` in
`next.config.js`, part of the `Content-Security-Policy` header): a host that is
not listed is refused. `next dev` adds `'unsafe-eval'` and Vercel previews add
`vercel.live` (the toolbar). **Connections are still report-only**
(`Content-Security-Policy-Report-Only`, `reportOnlyCsp`, which repeats the
rest): it blocks nothing. Both list only what the browser itself loads; add a
host together with its row here.

| Host | Directive | Loaded by |
|---|---|---|
| this site | all | pages, `/api/*`, `sw.js`, the script-reading and PDF workers, the split panes, Vercel Analytics and Speed Insights (`/_vercel/…`) |
| the Supabase project (`https` and `wss`; `http` and `ws` locally) | connect | `lib/supabase/client.ts`, uploads, Realtime |
| `sdk.scdn.co` | script, frame | Spotify Web Playback SDK (`lib/os/SpotifyContext.tsx`) |
| `api.spotify.com`, `accounts.spotify.com` | connect | `lib/spotify/*` |
| `*.spotify.com` (`https`, `wss`), `*.scdn.co` | connect | the SDK's own traffic |
| `open.spotify.com` | frame | Spotify embeds (`lib/spotify/refs.ts`) |
| `www.youtube-nocookie.com`, `player.vimeo.com`, `drive.google.com` | frame | `videoEmbed` (`lib/studio/media-kind.ts`) |
| `api.open-meteo.com` | connect | the weather view |
| `api.pwnedpasswords.com` | connect | the leaked-password check (`lib/account/password-strength.ts`) |

Images, media, styles and fonts are not restricted. `eval` is not allowed; zod runs `jitless` (`lib/validation`) so its probe for it is not reported. **Where reports go:** the
browser posts to `/api/csp-report` (`report-uri`; no session, 8 KB cap, 30 a
minute per address), which writes one `{"csp_report":…}` line (directive,
blocked and document address, no query or fragment) to the server's output:
Vercel › Logs, search `csp_report`. Hobby keeps those for one hour. To see them
while developing, read the `next start` output. Known report sources that are
not missing hosts: the finishing step's "Check the file" on a file linked from
another site, and Vercel's toolbar on previews. Enforcing connections and the
nonce step are BACKLOG 3.81.

`app/robots.ts` (`lib/security/robots.ts`) welcomes every crawler, search
engines and AI assistants included, to the public pages and the sitemap
(`app/sitemap.ts`: the front door, the showcase, the portfolio directory and
every public portfolio page), and asks them to stay off signed-in areas, share
links and APIs. It hides nothing: the proxy and the database rules do that.

`proxy.ts` answers what only a scanner asks for (`lib/security/probes.ts`:
dotfiles such as `/.env` and `/.git`, PHP and other server scripts, WordPress,
admin panels, backups and config files at the top of the site) with a bare 404
before any other work, and gives a signed-out caller of a signed-in API
(`/api/links`, `/api/references/*`) a 401 instead of a sign-in redirect.
