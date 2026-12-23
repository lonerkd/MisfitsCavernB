# 6 · The Lounge, voice and sound

Talking and listening. The Lounge is the crew's chat and voice — project
channels, community channels, DMs, guides. Sound (Library § Sound in the Studio) is music to work to
and for the film. Engineering detail:
[`lounge-and-audio.md`](../lounge-and-audio.md).

## Screens

| | Desktop | Phone |
|---|---|---|
| `/lounge` | <img src="screens/lounge--desktop.webp" width="420"> | <img src="screens/lounge--phone.webp" width="140"> |
| Library § Sound | <img src="screens/soundtrack--desktop.webp" width="420"> | <img src="screens/soundtrack--phone.webp" width="140"> |

## `/lounge`

`app/(suite)/lounge/page.tsx` (layout only), `components/lounge/useLounge.ts` (state, data, Realtime, handlers), `LoungeTopBar`, `ChannelRail`, `ChatHeader`, `MessagePane`, `Composer`, `CrewList`, `ThreadPanel`, `components/lounge/LoungePanels.tsx`,
`LoungeEmpty` (empty states, welcome), `lib/lounge/audience.ts`, `lib/lounge/rail.ts`, `lib/webrtc/voice.ts`.

- **Left (the rail, three areas)**: a pinned *Learn / What's new* link to the
  hub, then **Productions** (the active production's text channels, then its
  voice room; suggested channels from the brief; other productions' public
  channels), **Community** (site-wide channels) and **People** (a find-someone
  box that starts a direct message, then the conversations: open, unread, opened
  this visit). Each area is collapsible (remembered on the device) and shows its
  unread count; rows show unread, private, announce-only, and "N in" for the
  voice room you are in. The crew list with presence stays on the right (desk).
  No production: Productions explains itself and links to Projects.
- **Phone**: the rail is the home screen; a channel pushes the conversation
  full screen with a back button; the thread panel is a full-screen sheet.
  Sideways, rail and conversation sit side by side only with 700 px of usable
  width after the safe areas (`loungeSplit`, `data-split` on `.mc-lounge-body`).
- **First visit**: a banner points to What's new and Learn (dismissed per device).
- **Centre**: the conversation — messages, threads (`parent_message_id`),
  reactions (`toggle_message_reaction`), edit own (`edit_message`, "(edited)"),
  pin (`pin_message`), delete (sender or channel manager), typing presence.
- **Header**: topic, Pinned panel, search (`search_lounge`: word starts,
  newest 40, jumps to the message — switching project if needed), manage
  (audience, post policy, private roster, Discord webhook).
- **Voice**: a voice channel is a full-mesh WebRTC room (2–8 people);
  signalling over Realtime broadcast; the newcomer makes the offers. Speaking
  rings on avatars. A 9th person is turned away (`lib/webrtc/mesh.ts`): error
  toast and a "room is full" line, no connections opened; seats go to the
  earliest eight by join time, so a simultaneous join resolves the same way on
  every client.
- **Unread**: `lounge_reads` + `lounge_unread()`; badges on channels, DMs, the
  tab bar and the island.
- Deep links: `?channel=<id>`, `?dm=<user>` (notifications use them).
- States: no project (community + DMs only) · no conversation chosen · empty channel
  (managers get Manage) · read-only (post policy) · private (roster) · offline (send fails, toast) ·
  voice connecting / connected / failed.

### Who sees what

| Scope | Audience | Who |
|---|---|---|
| Community | `users` / `admins` | everyone signed in / admins |
| Project | `team` | owner + all crew |
| Project | `owners` | owner + leads |
| Project | `above` / `below` | owners + above / below-the-line crafts |
| Project | `guests` | owners + viewers |
| Project | `public` | anyone signed in reads |

Private narrows any of these to a roster. Project channels are created by
the owner or crew; community channels by admins.

### Discord bridge

A channel can post to a Discord webhook (`discord_integrations`, never
readable by browsers). `/api/discord/notify` (Bearer token; caller must see
the channel) reads the webhook with the service role and posts;
`/api/discord/test` checks it. Webhook URLs are re-validated before every
fetch.

## `/hub` — the newsletter (Lounge overhaul L1)

`app/(suite)/hub/page.tsx`, `app/(suite)/hub/[id]/page.tsx`,
`app/(suite)/admin/hub/page.tsx`, `lib/hub/posts.ts`, `lib/hub/markdown.ts`,
`components/hub/`. Data: `hub_posts`, `hub_reads`
(`20261025000000_hub_posts.sql`).

- **What it is**: Misfits Cavern talking to everyone who uses The Cavern —
  *What's new* (updates) and *Learn* (guides), each post for everyone or one
  audience (developers, filmmakers, buyers, investors). Where sign-in lands.
- **Reading**: tabs for the two sections, audience pills (an audience page
  shows its posts plus posts for everyone), pinned first then newest, "New"
  until the post is opened. A post's body is a small markdown subset rendered
  as React elements — no HTML from a post ever reaches the page; links are
  http(s) or in-app paths only.
- **Writing** (`/admin/hub`, admins only): draft, preview, publish now or take
  back to draft, pin, mark important, delete (confirmed). Publishing an
  **important** post sends one notification to every account (type `hub`,
  always on) — and so a push to every installed phone.
- **Who sees what**: signed in — published posts; admins — drafts too; anon —
  nothing. Each person's reads are their own. Persona test:
  `tests/integration/hub.test.ts`.
- **Status** (L2, on for everyone; its flag was retired 2026-11-21): an incident is a hub post of kind `incident` with a
  severity (minor / major / critical) and `resolved_at`; admins create it at
  `/admin/hub`, post running updates and resolve or reopen it on its page
  (`components/hub/IncidentDetail.tsx`, table `hub_incident_updates`,
  `20261026000000_hub_status.sql`). Publishing an incident always notifies
  everyone; resolving doesn't. While one is open, a banner across the suite
  (`components/hub/IncidentBanner.tsx`) shows the most severe, dismissible per
  incident for the session; it rechecks every 60 s. The Status tab lists open
  incidents first (most severe), then resolved ones.
- **Help** (L3, on for everyone; its flag was retired 2026-11-21): `/hub/help` — a person opens a support case (subject,
  message, the page they came from via `?from=`) and follows it at
  `/hub/help/<id>`; admins work the queue at `/admin/support` (needs an answer
  / waiting on them / resolved). Tables `support_cases` and
  `support_case_messages` (`20261027000000_hub_support.sql`): only the opener
  and admins read a case; only admins change its status; whether a message is
  an admin's is set by the database. An admin's answer moves the case to
  waiting and notifies the opener (so a push); the opener's message moves it
  back to open and notifies the admins. Persona test:
  `tests/integration/hub-support.test.ts`.
- **Case studies** (L4, on for everyone; its flag was retired 2026-11-21): a hub post of kind `case_study`, which
  an admin may link to one production — **only if its owner opted in**. The
  owner flips "Allow a case study about this production" in Studio › Share
  (`projects.case_study_ok`, default off, creator-only); the post then shows
  the production's title and logline to signed-in readers
  (`hub_case_study_project`). Withdrawing consent unlinks every case study
  about it and takes it back to draft (`20261028000000_hub_case_studies.sql`).
  Admins pick from consenting productions only (`admin_case_study_projects`).
  Persona test: `tests/integration/hub-case-studies.test.ts`.
- **Known gaps**: no scheduling UI (a future `published_at` works in the data);
  no image upload (cover is an https link); Help has no screenshot attachment
  and no email (in-app and push only until 3.15); a case study shows the
  title and logline only, not the production's media or a link to it.

## Sound — Library § Sound (`/studio?tab=library&section=sound`)

**The full-screen cavern** (the button on the deck and the corner player; `components/shell/CavernVisualizer.tsx`, `cavernScene.ts`, `lib/cavern/`): a hooded traveller, a dark silhouette lit by its own lantern, runs through an endless seeded cave painted in light (four depths of ink-blue rock with fog between them, stalactites and stalagmites the song's seed places, a beam that breathes, a wet floor that catches the glow, framing rock, a vignette and grain; rebuilt 2026-11-18, the earlier stick figure on outlines was scrapped). Arrow keys / WASD or a held pointer steer (right faster, left slower, up leaps, down crouches); idle for 6 s and it explores on its own; no way to lose. It follows the player (the cave is seeded by the song, the light takes the cover's colour, it strolls when paused) but is not beat-synced by default: Spotify gives a page no audio signal. **Opt-in listening** ("Listen to the music", desktop Chrome / Edge): the person shares a tab or the screen with audio and the lantern flares on the beat and swells with the loudness; nothing is recorded or sent. **`/cavern`** is the cave as its own page, for a second screen. **One cavern for the suite (2026-11-10):** `CavernProvider` (`lib/cavern/CavernContext.tsx`) and `CavernHost` in the `(suite)` layout hold it (closed, full screen, or **a small window in the corner** above the island: Minimise or Esc shrinks it and it keeps going across pages; the corner window takes no keys). (The first-person Dive and its Sound toggle were removed 2026-11-18; the corner window is always silent.) **Pointer:** a mouse steers by hovering, with no click and no capture; a finger by holding. **Fullscreen** is a button (F), never automatic, and leaving it does not close the cave.

`components/audio/SoundRoom.tsx` (the room that was `/soundtrack` until 2026-12-10; the old address redirects, `?tab=` → `&sound=`), `lib/spotify/*`, `GlobalAudioWidget`:
- **Scenes timeline** (a tab; `components/audio/SceneTimeline.tsx`,
  `lib/audio/timeline.ts`): the script's scenes left to right (width by
  length: table read, else page eighths at a page a minute), each coloured by
  its mood (`lib/spotify/moods.ts`: scored against what the scene describes),
  a lane per role with each tagged track over its scene, hatched gaps where a
  scene has no music; "Find music for this scene" opens Find with the mood's
  search; owners and writers tag, remove and drag a bar to move its tag (with
  undo). **Deep links (2026-11-15; `lib/audio/links.ts`):** a selected scene's
  "Open in the script" and a Library track's scene go to
  `/editor?script=<id>&scene=<id>` (the editor's own scene link, also used by
  the Studio); `&sound=search|scenes|library` opens that room, and the
  editor's Sound panel links back with "Open in Sound".
- **Tag to a scene from Find** (`components/audio/TagToScene.tsx`,
  `placeTrackInScene` in `lib/supabase/audio.ts`): owners and writers get a
  scene picker on each track result; Tag saves it to the project and tags it
  there as a temp score in one step (a track already saved is retagged, not
  copied; one in another scene moves, and the toast says so). Opened from the
  timeline’s "Find music for this scene", the picker starts on that scene.
- **Spotify**: connect (OAuth PKCE → `/auth/spotify-callback`, tokens in
  `spotify_connections`; client id only, no secret — `.env.example` names the
  setup), search, play in the global widget (Web Playback SDK). **Premium is
  read, never assumed** (`lib/spotify/account.ts`, `GET /me` → `product`):
  Premium plays full songs in the app; a Free account is put in Free mode
  (Spotify's embedded previews, `ListenWithoutPremium` + per-row Preview) and
  the dead Play control is not shown. The choice is per account and resets on
  disconnect or an account switch; a refused play says why (Premium wall,
  player gone, expired sign-in) instead of failing silently. Consent itself
  is the listener's tap on Spotify's page; in Development Mode the app owner
  must allowlist each listener in the Spotify dashboard first.
  **Redirect addresses** (`lib/spotify/redirect.ts`): Spotify only accepts
  addresses registered *exactly* in the Spotify app's settings, over https or on
  `127.0.0.1` (not `localhost`), and the sign-in state lives in the tab that
  started it, so the person must come back to the same site. The app therefore
  connects only from the deployed site (`https://misfits-cavern-b.vercel.app`, or
  the https `NEXT_PUBLIC_APP_URL`) and from `127.0.0.1`; anywhere else (a Vercel
  preview, `localhost`) it says why in a toast instead of sending the person to
  Spotify's red "Invalid redirect URI" page. **Register** in the Spotify
  dashboard › the app › Redirect URIs:
  `https://misfits-cavern-b.vercel.app/auth/spotify-callback` and, for local
  work, `http://127.0.0.1:<port>/auth/spotify-callback`; remove any
  `http://localhost…` entry. The address sent at sign-in is kept and reused for
  the token exchange, so the two can't drift.
- **Save to the project** (`project_audio_references`) — the project's sound
  **Library** (a room in § Sound; `components/audio/SoundLibrary.tsx`,
  `lib/audio/library.ts`): saved songs, uploaded sound files and the project's
  sound effects in one list, filtered by kind, role, scene and tag, tagged in
  place (owners and writers only), played, removed and uploaded.
- **SFX library**: upload sounds (≤ 20 MB) to the public `sfx_library`
  bucket (`sfx_assets`), play them back.
- States: not connected · connected Premium (in-app playback) · connected
  Free (previews) · account unknown yet · player connecting/failed · no
  active project.

## Rules

- `messages` has no UPDATE policy: edits, pins and reactions are definer RPCs
  that check the caller first.
- `search_lounge` runs as the caller (RLS decides what's found).
- Uploads to `sfx_library` only into `<your id>/…`.

## Known gaps

- Voice is mesh: capped at 8 (the 9th is turned away); beyond that it needs an
  SFU (BACKLOG 3.24).
- Lounge DMs and messages aren't end-to-end encrypted (fine for a crew tool;
  say so in the privacy policy — it does).
