# 5 · The Studio

`/studio` — the production workspace: one project at a time, from references
to delivery. Tabs open with the project's phase (§11). URL: `?tab=` and, for
Production, Story and Post's tools, `?view=`; sections inside Story and Library, `?section=`; the project is the active one (`mc_active_project`) or
`?project=`. Engineering detail:
[`studio-and-preproduction.md`](../studio-and-preproduction.md).

## Screens

| Tab / view | Desktop | Phone |
|---|---|---|
| Overview | <img src="screens/studio-overview--desktop.webp" width="380"> | <img src="screens/studio-overview--phone.webp" width="120"> |
| Library | <img src="screens/studio-library--desktop.webp" width="380"> | <img src="screens/studio-library--phone.webp" width="120"> |
| Scenes | <img src="screens/studio-scenes--desktop.webp" width="380"> | <img src="screens/studio-scenes--phone.webp" width="120"> |
| Production › Story | <img src="screens/studio-production-story--desktop.webp" width="380"> | <img src="screens/studio-production-story--phone.webp" width="120"> |
| Production › Breakdown | <img src="screens/studio-production-breakdown--desktop.webp" width="380"> | <img src="screens/studio-production-breakdown--phone.webp" width="120"> |
| Production › Readiness | <img src="screens/studio-production-readiness--desktop.webp" width="380"> | <img src="screens/studio-production-readiness--phone.webp" width="120"> |
| Production › Schedule | <img src="screens/studio-production-schedule--desktop.webp" width="380"> | <img src="screens/studio-production-schedule--phone.webp" width="120"> |
| Production › On set | <img src="screens/studio-production-onset--desktop.webp" width="380"> | <img src="screens/studio-production-onset--phone.webp" width="120"> |
| Production › Crew | <img src="screens/studio-production-crew--desktop.webp" width="380"> | <img src="screens/studio-production-crew--phone.webp" width="120"> |
| Production › Locations | <img src="screens/studio-production-locations--desktop.webp" width="380"> | <img src="screens/studio-production-locations--phone.webp" width="120"> |
| Production › Money | <img src="screens/studio-production-money--desktop.webp" width="380"> | <img src="screens/studio-production-money--phone.webp" width="120"> |
| Production › Paperwork | <img src="screens/studio-production-paperwork--desktop.webp" width="380"> | <img src="screens/studio-production-paperwork--phone.webp" width="120"> |
| Post | <img src="screens/studio-post--desktop.webp" width="380"> | <img src="screens/studio-post--phone.webp" width="120"> |
| Promos | <img src="screens/studio-promos--desktop.webp" width="380"> | <img src="screens/studio-promos--phone.webp" width="120"> |
| Pitch | <img src="screens/studio-pitch--desktop.webp" width="380"> | <img src="screens/studio-pitch--phone.webp" width="120"> |
| Share | <img src="screens/studio-share--desktop.webp" width="380"> | <img src="screens/studio-share--phone.webp" width="120"> |
| `/call/[id]` (crew's call sheet) | <img src="screens/call-sheet--desktop.webp" width="380"> | <img src="screens/call-sheet--phone.webp" width="120"> |

## Tabs

| Tab | What it's for | Key data |
|---|---|---|
| **Overview** | the project at a glance: phase, what's next, counts | `project_progress` |
| **Story** | one surface for the script's story (owner, 2026-12-10): sections **Story** (beat board + character bible, `?view=story`), **Scenes** (`?section=scenes`: one card per scene heading — references, note, colour, shoot day, status, shot list with the shot designer, open post notes), **Breakdown** (`?section=breakdown`, Production's chip opens here), **World** (`?view=world`: canon — places, rules, lore, timeline the story obeys; world *references* are material and live in the Library, one whole-card door away). Old `?tab=scenes` and `?tab=production&view=breakdown` links land here and the address is rewritten | `scenes`, `scene_media`, `shots`, world record |
| **Library** | the project's material layer (owner, 2026-12-10): sections **References** (every reference: uploads, links, a pasted image or link kept on paste, filters by kind, board and where an item is used — on scenes / unfiled / in lookbook; items can be **archived**, hidden by default behind a "Show archived" chip, off the share link), **Find** (`?section=find`: script-first — the project's latest script read into a brief (`lib/references/script-brief.ts`), each scene's mood, place, time and speaking characters making five searches (music in Sound via `&q=`, stills, clips, films, music videos; derived words only, shown on the buttons, never dialogue or names), plus Openverse images, films (Wikidata) whose stills are a step of their own, and clips/films/music videos (`/api/references/videos`: Internet Archive, or YouTube with a server key), kept with credit; `&scene=<n>` opens on that scene, linked from the editor's scene references panel), **Mood boards** (`?section=boards`), **Sound** (`?section=sound`: the Sound room folded in from `/soundtrack` — Spotify Find, scenes timeline, sound library, `&sound=` for its inner tab; no phase lock, notes projects keep it), **Pitch** (`?section=pitch`: the deck in the room, and the pitch board editor beneath it: blocks pulled from the project's images, scenes, budget, crew and script, or written; nothing is made until Start, and blocks are public once a link is published; `/projects/[id]/pitch` redirects here), **Promos** (`?section=promos`: campaigns, distribution-module gated, delivery-phase locked). Old `?tab=pitch`, `?tab=promos` and `?tab=library&view=boards` links land on their section; `/soundtrack?tab=X` redirects to § Sound with `&sound=X`, `/projects/[id]/world` to Story § World and `/projects/[id]/pitch` to § Pitch | `media`, `transcript_lines`, `campaigns`, bucket `project-media` |
| **Production** | Readiness (the default) · Schedule · On set · Cast · Crew · Locations · Money · Paperwork (below); the All tools list runs in the job's order (`PRODUCTION_GROUPS`); Story, World and Breakdown open in Story and the After the shoot group's post tools in Post | |
| **Post** | Cut review (link or library video, timecoded notes by department, tied to scenes and script lines, `CutPlayer` seeks YouTube/Vimeo/`<video>`), Paper edit, **Finishing path** (the format's post stages, then its deliverables, each ticked only when its proof is real: a locked cut, its department's notes resolved, the spotting approved, the cues cleared, the VFX approved, the steps before it done, its file attached; a Go per blocker, *Your part* by craft or assignment, *Only mine*, landmark badges; `?section=pipeline` opens it), Your own items (ticked by hand); **the tools that feed post** open here (`POST_VIEWS`: Editorial handoff, Sound spotting, Music cues & licensing, VFX shots; `?tab=post&view=<id>`, an old `?tab=production&view=<id>` link lands here too; never phase-locked, as before) | `post_cuts`, `post_notes`, `post_items` (`step_key`, asset, `done_at/by`), `project_progress().finish` |
| **Share** | visibility (Private · Team · Anyone with the link · Public), which items are published to the lookbook, the link | `projects.visibility`, `media.shared` |

The Overview's Recent activity shows project library additions/uploads, crew
invitations and role changes, locked script revisions, and issued call sheets
to project members. Paperwork activity is restricted to shapers; its feed text
does not include document titles, filenames or personal details.

## Production views

| View | What it does |
|---|---|
| **Story** (in Story) | beat board — **Add to script** appends a beat to the project's script as a Fountain section + synopsis (`lib/scriptos/beats.ts`, `append_to_script`; open editors get it live and keep their own typing); character bible with a look-board per character (`character_media`) |
| **Breakdown** (in Story) | elements by category or per-scene sheets; status, cost, owner; **Categories & rates** (data, not code); **Push to budget** (`Breakdown · <category>` lines); printable sheets |
| **Readiness** | can we shoot it? each scene checked against cast, breakdown, shots, a dated day, references; grouped by shoot day; "what unblocks the most"; every blocker links to its fix |
| **Schedule** | stripboard (INT/EXT × DAY/NIGHT colours), drag or Alt+←/→ between days, Earlier / Later on a day to swap the whole day with its neighbour (not across a sent call sheet; Ctrl+Z puts it back), pages vs day length, company moves (with the distance when both places have coordinates), a **date on each day** and **its light** — sunrise, sunset and magic hour where it shoots, with a warning when exterior day scenes run past sunset, night exteriors wrap before dark, or the call is before sunrise (`lib/film`) — auto-schedule, Day out of days, print; **call sheets** per day: calls, wrap, address, weather, the day's light, per-person calls; **issue** (versioned, notifies) and reminders |
| **On set** | today's sheet, your own call, the day's clock (call · rolling · lunch · back · wrap), shots Got / Drop, wrap scene, continuity notes with phone photos, day notes; works offline (`e2e/onset-offline`) |
| **Crew** | crew with crafts and roles, presence, availability (`project_availability`), recruiting (job posts from the brief) |
| **Cast** | casting's one home: each character's actor, scenes and shoot days, and the Casting Board (candidates, auditions, `character_castings`) |
| **Locations** | one record per location the script names (made with its scenes): status, permit, address, contact, cost, notes; **where it is** — "I'm here now" or pasted coordinates / a map link, and a time zone — and **its light** on each dated day it shoots; scenes link to it (`scenes.location_id`) |
| **Money** | budget vs actuals, vendors, expenses (committed / paid, receipt from the library), timesheets (submit → approve) — shapers only |
| **Paperwork** | permits, insurance, releases, contracts: status, person / vendor / location, files in `project-papers`; a granted permit updates its location. **Permits** (All tools › Prep) is this view narrowed to permit documents — Paperwork is permits' one home (owner, 2026-12-05); it also offers exteriors nobody has checked and copies in the old Permits list on a press |

## `/call/[id]` — the crew's call sheet

Where a call sheet notification lands: the viewer's own call on top, "Got it"
(acknowledges *this* version — `ack_call_sheet`), the day, the scenes,
everyone's calls. Members of the production only. The owner sees who has
acknowledged.

States (`lib/studio/call-sheet-load.ts`): loading · ready · **not found**
(removed, or not on the production — an info toast, and a line in Admin ›
Errors with the sheet's id, digest `call-sheet:missing`) · **couldn't load**
(the reason, "Try again", an error toast, and the error in Admin › Errors,
digest `call-sheet:load-failed`). A new sheet or a retry never shows the last
one's data.

## Rules

- Everything is project-scoped (`can_access_project`); money, paperwork,
  issuing and planning need `can_shape_project` (owner, lead, contributor).
- Crew add to the library and delete what they added; only the owner deletes
  others' items or decides what's published (`media_guard`).
- Readiness and milestones are *read* from the data — nothing is ticked by
  hand.
- Everything is live (Realtime) for the whole crew; `useLiveRows` reloads on
  reconnect and keeps local writes.

## Connections

Script → scenes, breakdown, characters, shots. Breakdown → budget, call
sheets, readiness. Schedule → Today, `/call`, On set, notifications. Library →
share page, `/m` permalinks, showcase, pitch, portfolio. Post notes →
editor margins. Brief → Crew and Cast hints, Breakdown hints, role posts.

## Known gaps

- Studio's graph is 140 files; tabs are client-rendered in one page — a
  candidate for route segments per tab in the restructure.


## Character bible: what the script says (2026-11-22)

Under the bible cards (Story › Story): who talks to whom (pairs ranked by strength, a diagram of the top twelve that scrolls in its own box), consistency warnings with a jump to the editor line and a device-local dismissal, and Print / PDF + CSV of the character bible (overview, then a page per main character). Derived from the script; nothing stored. Detail: `scriptos-engine.md`.
