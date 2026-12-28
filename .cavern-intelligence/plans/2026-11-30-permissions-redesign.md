> **Status (2026-12-28):** design record, being ported to today's main (owner, 2026-12-28: "Finish it"). Direction and order live in [`CANON.md`](../CANON.md). The original build is on `claude/b4-perms` and `claude/ia-redistribute` (Nov 30, never merged); §10 is the port plan.

# Permissions, redesigned for the whole suite (2026-11-30)

**Owner's brief (2026-11-30):** "design the whole thing", in depth, for everything in the project; site data is not live, so nothing needs preserving (no compatibility shims, no equivalence step); an outsider leak is still P0. The owner accepted D1–D5 of the first draft; on D2 ("a project's lead shouldn't be hiring lol but sure do that") the lead's hiring right is **one data row**, trivial to delete, and hiring otherwise comes from the craft.

This replaces the first draft of the same name (commit `78a262a0`), which only re-pointed `can_shape_project`. Its critique is section 0. Built in the migrations `20261130100000`–`20261130100700` (section 9 lists what each does).

Sources read: the latest definition of every helper, policy and definer function in `supabase/migrations/`, the live list in `supabase/schema.fingerprint` (122 RLS tables, 364 policies, 6 buckets, the Realtime topic rules), the API routes, and every client mirror (`useCanShape`, `useMyCapabilities`, `canWriteVersions`, `canEditBoard`).

---

## 0. What was wrong with the first draft

1. **It kept the special case and renamed it.** `project.edit` ("work on the project") was `can_shape_project` under another name, and six unrelated things stayed on it (the brand kit, link tidying, who acknowledged a change, department records). A capability has to say *what* it protects.
2. **It left the biggest hole as a "follow-up".** About 40 tables write through `can_access_project`, which counts a **view-only member** as a writer: the script, scenes, the schedule, call sheets, the breakdown, locations, shots, post, the library. A viewer could rewrite the script through the API. That is the main thing to fix, not a footnote.
3. **It mapped uses, not areas.** Each place got the nearest capability, so the same table could be guarded by three ideas. The redesign starts from the suite's areas and gives each one read and write rules, then fits every table into an area.
4. **It kept two words for one idea.** `is_project_member` and `can_access_project` differ only in leaving out the owner; four tables used one, the rest the other. One helper now.
5. **Owner-only by accident.** Casting notes, casting history, auditions, the story interview, the world and change reviews were owner-only because their first author wrote `is_project_creator`, not because anyone decided it. Each is now in its area.
6. **No way to prove coverage.** Nothing failed when a new table shipped with `can_access_project` on its write policies. The redesign adds a map and a test that fails for any table or policy without a rule.

---

## 1. The model in plain words

- **The owner** (whoever created the project) can do everything, always. A few things only the owner can do, by design (section 4).
- **Everyone else on a project** is a crew row with an **access level** (`lead`, `contributor`, `viewer`), a **status** (`pending`, `confirmed`, `declined`) and one or more **crafts** (a primary `project_crew.craft`, extras in `project_crew_crafts`).
- **What a person can do** is a set of named **capabilities**. They come from three places, added up:
  1. their access level's template (`tier_capabilities`, data);
  2. each of their crafts' templates (`craft_capabilities`, data);
  3. the owner's per-person switches (`crew_capability_overrides`), which win both ways.
- **The ceiling:** a viewer never holds a capability that changes project data (`capabilities.edits = true`), however it was granted. A viewer can still hold read capabilities (an investor who sees the budget) and comment.
- **Only confirmed counts.** A pending or declined invitee holds nothing and reads nothing.
- **Visibility** (`projects.visibility`):
  - `private`: the owner only. Crew rows exist but count for nothing.
  - `team` (the default): the owner and confirmed crew.
  - `link`, `public`: the same for the data; outsiders get a public page **only** through definer functions that return chosen fields (`get_shared_project`, `get_public_showcase`, the share-token functions). No table policy lets an outsider read a project row.
- **Reading** ordinary project data needs only membership (`can_access_project`). **Sensitive reads** (budget, casting submissions, paperwork, review links, schedule versions) need a capability. **Every write** needs a capability, or is a person's own row (section 3).
- **Project type does not change the rules.** Film, series, advert, copywriting, YouTube, podcast and prose projects use the same areas. A format that has no use for a tool does not show it. Creator-lane titles (Host, Account lead, Sponsor) are labels on the same crafts (`lib/roles/toolkit.ts`).

---

## 2. The capability catalogue (23)

Names are `area.verb`. **E** = edits (a viewer can never hold it).

| Key | Label | E | Protects |
|---|---|---|---|
| `project.setup` | Set up the project | E | the brief, brand kit and client references, project settings, advancing the phase |
| `project.contribute` | Add to the project's shared lists | E | to-dos, set log, links between things, department records |
| `project.comment` | Comment and take notes | – | margin notes, project notes, notes on cuts, review comments, starting a project channel |
| `script.write` | Write the script and story | E | scripts and their parts, characters, the story bible, beats, the world, the story interview, reading corrections, change reviews |
| `breakdown.write` | Tag the breakdown | E | breakdown elements and categories, who is in each scene, continuity states |
| `shots.write` | Plan shots | E | the shot list |
| `schedule.write` | Edit the schedule | E | shoot days, the stripboard, schedule versions, call sheet drafts, milestones, crew's dates away |
| `callsheet.issue` | Issue call sheets | E | issuing and re-issuing a call sheet |
| `locations.write` | Edit locations | E | locations, scouts, permit records |
| `media.write` | Add to the library and boards | E | uploads, open boards, references on scenes and characters, music and sound references |
| `media.curate` | Curate the library and locked boards | E | archiving, locked and private boards, others' uploads |
| `share.publish` | Publish share links | E | anything an outsider can open by link: board links, a script's link, the published lookbook |
| `budget.read` | See the budget | – | budget lines, fringes, vendors, expenses, purchase orders, claims |
| `budget.write` | Run the budget | E | the same, plus everyone's hours |
| `casting.read` | See casting submissions | – | candidates, photos, auditions, audition days, casting notes and history |
| `casting.decide` | Decide casting | E | the same, and who plays whom |
| `paperwork.read` | See paperwork | – | documents, signing requests, papers |
| `paperwork.write` | Run paperwork | E | the same |
| `crew.hire` | Hire onto the project | E | posting a job for the project and accepting an applicant into the crew |
| `post.write` | Work on post | E | cuts, the finishing path, transcripts, VFX shots, music cues, editorial records |
| `review.request` | Send work for review | E | versions, review links, ad deliverables |
| `review.approve` | Approve cuts and versions | E | locking a cut, confirming a version the client decided |
| `release.write` | Run the release | E | campaigns |

Removed: `media.approve` (unused; its meaning is now `media.curate` and `review.approve`).

### Access-level templates (`tier_capabilities`)

| Level | Capabilities |
|---|---|
| viewer | `project.comment` |
| contributor | `project.comment`, `project.contribute` |
| lead | `project.comment`, `project.contribute`, `crew.hire` ← **the one row the owner may want gone**: `delete from public.tier_capabilities where tier = 'lead' and capability = 'crew.hire'` (an admin can do it from the database; it is data, not code) |

D1 (a member with no craft gets general work only) is this table: a craftless contributor holds exactly comment and contribute.

### Craft templates (`craft_capabilities`), every craft

Tier capabilities are added on top. A dash means "nothing beyond the access level".

| Department | Craft | Capabilities |
|---|---|---|
| Writing | Writer | script.write, media.write, review.request |
| | Story editor | script.write, media.write, review.request, share.publish |
| | Showrunner | project.setup, script.write, breakdown.write, media.write, media.curate, share.publish, review.request, review.approve, budget.read, casting.read, crew.hire, release.write |
| | Story producer | project.setup, script.write, media.write, share.publish, review.request, casting.read |
| Direction | Director | project.setup, script.write, shots.write, media.write, media.curate, share.publish, review.request, review.approve, casting.read, casting.decide |
| | First assistant director | breakdown.write, shots.write, schedule.write, callsheet.issue, media.write |
| | Second assistant director | schedule.write, callsheet.issue, media.write |
| | Script supervisor | breakdown.write, media.write |
| Production | Producer | project.setup, breakdown.write, schedule.write, callsheet.issue, locations.write, media.write, media.curate, share.publish, budget.read, budget.write, casting.read, casting.decide, paperwork.read, paperwork.write, crew.hire, review.request, review.approve, release.write |
| | Line producer | breakdown.write, schedule.write, callsheet.issue, locations.write, media.write, share.publish, budget.read, budget.write, casting.read, paperwork.read, paperwork.write, crew.hire, review.request |
| | Production manager | breakdown.write, schedule.write, callsheet.issue, locations.write, media.write, budget.read, budget.write, casting.read, paperwork.read, paperwork.write, crew.hire, review.request |
| | Production coordinator | schedule.write, callsheet.issue, locations.write, media.write, budget.read, casting.read, paperwork.read, paperwork.write, crew.hire |
| | Production accountant | budget.read, budget.write, paperwork.read, paperwork.write |
| | Production assistant | media.write |
| | Location manager | locations.write, media.write, paperwork.read, paperwork.write |
| | Casting director | casting.read, casting.decide, media.write, paperwork.read, crew.hire |
| Camera | Director of photography | shots.write, media.write, budget.read |
| | Camera operator | shots.write, media.write |
| | First / Second assistant camera, Steadicam operator, Drone operator, DIT, Stills photographer | media.write |
| Lighting & grip | Gaffer, Key grip | media.write, budget.read |
| | Electrician, Grip | media.write |
| Sound | Production sound mixer | media.write, budget.read |
| | Boom operator | media.write |
| | Sound designer | media.write, post.write, budget.read |
| | Re-recording mixer | media.write, post.write |
| Art | Production designer | breakdown.write, media.write, media.curate, budget.read |
| | Art director | breakdown.write, media.write, budget.read |
| | Set decorator, Prop master | breakdown.write, media.write |
| Wardrobe, hair & makeup | Costume designer | breakdown.write, media.write, budget.read |
| | Wardrobe assistant | media.write |
| | Makeup artist, Hair stylist, SFX makeup artist | breakdown.write, media.write |
| Editorial & post | Editor | post.write, media.write, review.request |
| | Assistant editor, Colorist, VFX artist, Motion designer | post.write, media.write |
| | Post supervisor | post.write, media.write, media.curate, share.publish, review.request, review.approve, budget.read |
| Music | Composer | post.write, media.write |
| | Music supervisor | post.write, media.write, budget.read, paperwork.read, paperwork.write |
| Performance | Actor, Stunt performer, Voice actor | – (they read the project; their own call, sides and documents) |
| Outside | Client | review.approve (as a contributor; a client invited as a viewer approves through the review link) |
| | Investor | budget.read (works for a viewer: it is a read) |
| | Distributor or festival guest, Press | – |
| Other | Multi-hyphenate, Other | media.write |

**Multi-craft** is the union. **Department scoping** (a gaffer sees only lighting's budget lines) is not in this design: the budget has no department column to key on (section 10).

---

## 3. Rule vocabulary

Every policy is one of these, and nothing else:

| Rule | Meaning | Helper |
|---|---|---|
| **member** | can open the project | `internal.can_access_project(project_id)` |
| **cap(x)** | holds capability x on the project | `internal.has_capability(project_id, 'x')` |
| **own** | the row is the caller's (`created_by`, `user_id`, `added_by`… = `auth.uid()`) | inline |
| **own + cap(x)** | your own row, and you hold x (you cannot keep editing after losing the right) | inline |
| **owner** | the project's creator, for the few things only an owner does (section 4) | `internal.is_project_creator(project_id)` |
| **script(read / write)** | through the script: a personal script's author, or member / `script.write` on the script's project | `internal.can_access_script`, `internal.can_write_script` |
| **channel** | the Lounge's own rules | `can_view_channel`, `can_post_channel`, `can_manage_channel` |
| **admin** | a platform admin | `internal.caller_is_admin()` |
| **anyone** | reference data readable by all | `true` |
| **rpc** | no direct write: a definer function writes, and checks its own rule | — |
| **service** | no policy: only the service role or a trigger writes | — |

Changing **someone else's** row in an area anyone may add to needs that area's curate or manage capability (`media.curate` for uploads, `project.setup` for notes and links, `schedule.write` for set log entries, `post.write` for cut notes). One pattern, stated once.

`can_shape_project` and `is_project_member` are **dropped**.

---

## 4. Owner-only, by decision

The owner holds every capability, and these are not capabilities at all (no one can be granted them):

- delete the project, transfer it, change its visibility (`projects` update and delete, `transfer_project`);
- invite, change and remove crew; set crafts; switch someone's capabilities (`project_crew`, `project_crew_crafts`, `crew_capability_overrides`). A person may remove themselves.
- set the finishing path up again once it has been emptied, and remove a step from it (owner decision, BACKLOG 3.52);
- decide credit requests from outsiders (`credit_requests`).

Why not a capability: whoever can change rights can give themselves any right, so rights stay with the owner. A producer who runs the crew asks the owner through "Ask the owner" (`request_capability`).

---

## 5. Every table

`R / I / U / D` = read, insert, update, delete. This table is also `lib/roles/access-map.ts`; the coverage test (section 7) holds the two together.

### 5.1 Project data

| Table | R | I | U | D |
|---|---|---|---|---|
| `projects` | owner or member | own (`creator_id`) | owner | owner |
| `project_crew` | own or member | owner | owner | owner or own (leave) |
| `project_crew_crafts` | own or member | owner | — | owner |
| `crew_capability_overrides` | own or owner | owner | owner | owner |
| `project_brief` | member | cap(project.setup) | cap(project.setup) | cap(project.setup) |
| `brand_rules` | member | cap(project.setup) + own | cap(project.setup) | cap(project.setup) |
| `ad_references` | member | cap(project.setup) + own | cap(project.setup) | cap(project.setup) and draft |
| `phase_gates` | member | rpc `advance_phase` (project.setup) | — | — |
| `scripts` (project) | member | cap(script.write) + own | cap(script.write) | cap(script.write) and (own or cap(project.setup)) |
| `scripts` (personal) | own | own | own | own |
| `script_characters`, `script_metadata`, `script_revisions` | script(read) | script(write) | script(write) | script(write) |
| `script_stash` | script(read) | own + script(write) | — | script(write) |
| `script_annotations` | member | own + cap(project.comment) | — | own or cap(project.setup) |
| `notes` | own; project scope: member; writer scope: script(read) | own, and private: personal or member; project: cap(project.comment); writer: script(write) | own | own, or project scope and cap(project.setup) |
| `characters` | member | cap(script.write) | cap(script.write) | cap(script.write) |
| `character_cards`, `character_arcs`, `character_relationships` | member | cap(script.write) + own | cap(script.write) | cap(script.write) |
| `character_media` | member | cap(media.write) + own | — | own + cap(media.write), or cap(media.curate) |
| `character_castings` | member | cap(casting.decide) | cap(casting.decide) | cap(casting.decide) |
| `story_interviews` | member | cap(script.write) | cap(script.write) | — |
| `project_beats`, `worlds` | member | cap(script.write) | cap(script.write) | cap(script.write) |
| `reading_corrections`, `reading_line_overrides` | member | cap(script.write) | cap(script.write) | cap(script.write) |
| `change_reviews` | member | cap(script.write) | cap(script.write) | cap(script.write) |
| `scenes` | member | cap(script.write) | cap(script.write) or cap(breakdown.write) or cap(schedule.write) | cap(script.write) |
| `scene_characters` | member | cap(script.write) or cap(breakdown.write) | same | same |
| `scene_states`, `scene_state_elements` | member | cap(breakdown.write) | cap(breakdown.write) | cap(breakdown.write) |
| `breakdown_elements`, `breakdown_categories`, `breakdown_dismissals`, `scene_elements` | member | cap(breakdown.write) | cap(breakdown.write) | cap(breakdown.write) |
| `shots` | member | cap(shots.write) | cap(shots.write) | cap(shots.write) |
| `project_locations` | member | cap(locations.write) | cap(locations.write) | cap(locations.write) |
| `shoot_days` | member | cap(schedule.write) | cap(schedule.write) | cap(schedule.write) |
| `schedule_versions` | cap(schedule.write) | cap(schedule.write) + own | — (immutable) | cap(schedule.write) |
| `call_sheets`, `call_sheet_calls` | member | cap(schedule.write) | cap(schedule.write) (issue columns only through rpc `issue_call_sheet`, callsheet.issue) | cap(schedule.write) |
| `call_sheet_acks` | member | rpc `ack_call_sheet` (member) | — | — |
| `change_acknowledgements` | own or cap(schedule.write) | own + member | — | own |
| `timeline_items` | member | cap(schedule.write) | cap(schedule.write) | cap(schedule.write) |
| `project_tasks` | member | cap(project.contribute) | cap(project.contribute) | cap(project.contribute) |
| `set_log` | member | own + cap(project.contribute) | own + cap(project.contribute), or cap(schedule.write) | same as U |
| `links` | member | own + cap(project.contribute) | — | own, or cap(project.setup) |
| `entities` | member | service (triggers) | service | service |
| `activity_feed` | own; member when no audience; cap(audience) when the row names one | own + member (and holds the audience it names) | — | — |
| `production_records` | member, and the kind's read capability if it has one | the kind's write capability + own | the kind's write capability | the kind's write capability |
| `media` | member | own + cap(media.write) | own + cap(media.write), or cap(media.curate); archiving needs media.curate and sharing needs share.publish (trigger) | own + cap(media.write), or cap(media.curate) |
| `scene_media` | member | own + cap(media.write) | cap(media.write) | own + cap(media.write), or cap(media.curate) |
| `mood_boards` | member, and (not private, or own, or cap(media.curate)) | own + cap(media.write); a locked or private board needs cap(media.curate) | open board: cap(media.write); else own + cap(media.write), or cap(media.curate) | same as U |
| `mood_board_items`, `mood_board_pins` | as their board | own + the board's edit rule | the board's edit rule | the board's edit rule |
| `mood_board_shares` | cap(share.publish) | cap(share.publish) + own | cap(share.publish) | cap(share.publish) |
| `project_audio_references` | own, or member | own + (personal, or cap(media.write)) | personal own, or cap(media.write) | own, or cap(media.curate) |
| `sfx_assets` | own, or member | own + (personal, or cap(media.write)) | own | own |
| `post_cuts` | member | own + cap(post.write) | cap(post.write) (locking needs review.approve, trigger) | own + cap(post.write), or cap(review.approve) |
| `post_items` | member | cap(post.write) (re-setting an emptied path: owner, trigger) | cap(post.write) | cap(post.write); a step: owner (restrictive) |
| `post_notes` | member | own + cap(project.comment) | own, or cap(post.write) (resolving) | own, or cap(post.write) |
| `post_paths` | member | trigger | — | — |
| `transcript_lines` | member | own + cap(post.write) | cap(post.write) | cap(post.write) |
| `item_versions` | member | own + cap(review.request) | cap(review.request); confirming also cap(review.approve) (trigger) | cap(review.request), drafts only |
| `review_links` | cap(review.request) | cap(review.request) + own | cap(review.request) | cap(review.request) |
| `review_comments` | the version is visible | own + cap(project.comment), on a sent version | — | — |
| `deliverables` | member | cap(review.request) | cap(review.request) | — |
| `campaigns` | member | cap(release.write) | cap(release.write) | cap(release.write) |
| `budget_items`, `budget_fringes`, `budget_item_fringes`, `vendors`, `expenses` | cap(budget.read) | cap(budget.write) | cap(budget.write) | cap(budget.write) |
| `timesheets` | own, or cap(budget.write) | own + member | own while submitted, or cap(budget.write); rates and decisions only cap(budget.write) (trigger) | same as U |
| `casting_candidates`, `casting_candidate_photos`, `casting_auditions`, `casting_audition_days`, `casting_audition_slots`, `casting_notes`, `casting_history` | cap(casting.read) | cap(casting.decide) | cap(casting.decide) | cap(casting.decide) |
| `project_documents` | cap(paperwork.read), or a document about you | cap(paperwork.write) | cap(paperwork.write) | cap(paperwork.write) |
| `signing_requests` | cap(paperwork.read) | cap(paperwork.write) + own, pending only | rpc (`void_signing`: paperwork.write; `sign_document`, `decline_signing`: token) | — |
| `guide_progress` | own | own + member | own | own |
| `credit_requests` | own or owner | own, an outsider to the project | owner | own while pending, or owner |
| `budget_alerts`, `context_notices` | service | service | service | service |

**The production-record kinds** move from a CHECK list into a table, `production_record_kinds (kind, write_capability, read_capability)`, so the rule is data and a new kind cannot ship without one:

| Kinds | Write | Read |
|---|---|---|
| `purchaseOrders`, `claims` | budget.write | budget.read |
| `safety`, `risks`, `comms`, `rehearsals` | schedule.write | member |
| `scouts`, `permits` | locations.write | member |
| `directorNotes` | script.write | member |
| `extras` | casting.decide | member |
| `vfxShots`, `editorial`, `cues`, `spotting` | post.write | member |
| `gear`, `wraps`, `cameraReports`, `soundReports`, `mediaOffloads`, `stills`, `costumes`, `makeup`, `scriptNotes` | project.contribute | member |

### 5.2 Personal, community and platform tables (unchanged; listed so the map is complete)

| Table | Rule |
|---|---|
| `profiles` | anyone reads; own writes |
| `calendar_feeds`, `push_subscriptions`, `spotify_connections`, `reading_memory`, `unavailability`, `hub_reads`, `lounge_reads`, `writing_days`, `portfolio_laurels` | own |
| `notifications` | own reads, updates, deletes; insert through `can_notify` |
| `portfolio_projects`, `portfolio_blocks`, `portfolio_media` | own writes; public pages readable by anyone |
| `jobs`, `job_applications` | the jobs board's rules; a job **for a project** needs cap(crew.hire) |
| `channels`, `channel_members`, `messages`, `discord_integrations` | channel; a **project** channel is started with cap(project.comment) |
| `audit_logs`, `client_errors`, `hidden_messages`, `reports`, `support_cases`, `support_case_messages`, `hub_posts`, `hub_incident_updates` | admin, plus own where a person files one |
| `capabilities`, `crafts`, `craft_capabilities`, `tier_capabilities`, `production_record_kinds`, `brief_questions`, `budget_templates`, `channel_presets`, `project_formats` | anyone reads; admin writes |

---

## 6. Everything that is not a table

### 6.1 Storage

| Bucket | Read | Upload | Delete |
|---|---|---|---|
| `project-media` (private) | member (path's project); shared items through `is_shared_media_object` | cap(media.write) | own + cap(media.write), or cap(media.curate) |
| `project-papers` (private) | `can_read_paper` (paperwork.read, or a paper about you) | cap(paperwork.write) | cap(paperwork.write) |
| `sfx_library` | own | own folder | own |
| `assets`, `studio-assets`, `sfx-library` (public, legacy) | anyone by URL | none (no policy) | none |

### 6.2 Realtime (`realtime.messages`)

`postgres_changes` follows each table's SELECT policy, so the table rules above decide who hears what. Topic rules:

| Topic | Join (read) | Send |
|---|---|---|
| `script_<id>` (Yjs edits, appended beats) | script(read) | **script(write)**: a viewer could otherwise broadcast edits that a writer's editor applies and saves |
| `presence:project_<id>` | member | member |
| `project:`, `activity:`, `prod-records:`, `notes_` | member (notes: script or project) | — |
| Lounge topics (`typing`, `voice`, `chan`, `thread`, `dm`, `lounge-*`, `notif-`, `live:`) | unchanged | unchanged |

### 6.3 Definer RPCs that touch a project

| Function | Rule |
|---|---|
| `issue_call_sheet` | cap(callsheet.issue) |
| `send_call_sheet_reminders` | service (cron) |
| `ack_call_sheet` | member, own |
| `advance_phase` | cap(project.setup) |
| `patch_project_settings` | cap(project.setup) |
| `transfer_project` | owner |
| `project_availability` | cap(schedule.write) |
| `respond_to_application` | the job's poster, cap(crew.hire), and cap(casting.decide) when the job casts a character |
| `void_signing` | cap(paperwork.write) |
| `sign_document`, `decline_signing`, `get_signing`, `get_review`, `add_review_comment`, `decide_review`, `get_shared_*`, `calendar_feed` | a token, not a person (unchanged) |
| `request_capability`, `my_capabilities`, `my_crew_invitations`, `respond_to_crew_invitation`, `project_context` | the caller about themselves (unchanged) |
| `get_person_credits`, `get_portfolio_page`, `get_press_kit` | public projects, or member (unchanged) |

Internal definer helpers that answer for **another** person (the over-budget alert, the stale call-sheet notice) call `internal.member_has_capability(project, user, capability)`, the one implementation `has_capability` also uses, so a rule change reaches them.

### 6.4 API routes

| Route | Key | Rule |
|---|---|---|
| `/api/discord/notify`, `/api/discord/test` | service, after verifying the caller's token | channel rules (`canSeeChannel`) |
| `/api/push/dispatch` | service | a shared secret (`PUSH_DISPATCH_SECRET`), called by the database |
| `/api/calendar/[token]` | anon | the feed's token |
| `/api/links`, `/api/references/*`, `/api/time` | none | no project data |

### 6.5 The interface

One mirror: `useMyCapabilities(projectId).can(key)` (`lib/roles/capabilities.ts`), which answers from `my_capabilities` (the database's own answer) or, while the owner previews a role, from the same templates (now including the access level's). `useCanShape` is removed. Each tool asks the capability of its area (`lib/roles/access-map.ts`), and:

- **without the write capability, a tool is read-only**: no add, edit, delete, drag or upload controls, and one quiet line (`NeedsCapability`) that says which permission it needs, with **Ask the owner**;
- **without a read capability** (budget, casting submissions, paperwork) the tool says so instead of looking empty;
- **a refusal from the database** names the permission: RPCs raise `42501` with `HINT = 'capability:<key>'`; `lib/roles/denied.ts` reads that hint (or, for a row-level refusal, the table and operation through the access map) so the message says "That needs “Edit the schedule”".

---

## 7. Proving it

`lib/roles/access-coverage.test.ts` (plain `npm run test`, no database) reads `supabase/schema.fingerprint` and `lib/roles/access-map.ts` and fails when:

1. a table with RLS is missing from the map, or the map names a table that does not exist;
2. a policy mentions `can_shape_project` or `is_project_member`;
3. a write policy on a project table has no capability, ownership, owner or admin rule in it (the viewer hole cannot come back);
4. a capability the map names for a table and operation is not in that operation's policies;
5. a policy names a capability that is not in the catalogue (`CAPABILITY_KEYS`);
6. a policy is open to `anon` on a table the map does not mark public.

The integration test `tests/integration/permissions-matrix.test.ts` holds the database's catalogue, tier templates and production-record kinds against `lib/roles/access-map.ts`, and walks the personas over one real write per area: the owner ✅, a contributor holding it ✅, a contributor without it ❌, a viewer ❌, a viewer granted it by override ❌ (the ceiling), a pending invitee ❌, the same holder on a private project ❌, an outsider ❌ (reads too).

---

## 8. Decisions taken (owner, 2026-11-30)

- D1 a craftless member gets comment and contribute only; D2 lead adds `crew.hire` as one deletable row; D3 the holders of the new capabilities are in the craft table above; D4 the story bible is writers' work; D5 a reader of paperwork reads signing requests.
- Nothing is preserved: craft templates are rebuilt, `media.approve` is removed, old policies are replaced wholesale.

---

## 9. Build order

Each migration replaces every policy on the tables it covers (a block drops them by table, so no old name survives), adds its persona tests, and is followed by the matching interface change and a commit.

| Migration | What |
|---|---|
| `20261130100000_perm_catalogue` | the catalogue (23), `tier_capabilities`, every craft template, `production_record_kinds`, `member_has_capability`, `has_capability` on it, `can_write_script`, `require_capability` (the 42501 + hint helper) |
| `20261130100100_perm_script_story` | scripts and their parts, characters and the story bible, beats, world, interview, reading corrections, change reviews, notes, margin notes, the script Realtime topic |
| `20261130100200_perm_scenes_breakdown_shots_locations` | scenes, scene characters and states, the breakdown, shots, locations |
| `20261130100300_perm_schedule` | shoot days, schedule versions, call sheets, milestones, to-dos, set log, acknowledgements, `issue_call_sheet`, `project_availability`, the stale notice |
| `20261130100400_perm_media` | the library, boards, shares, scene and character references, audio and sound references, the `project-media` bucket, the media guard |
| `20261130100500_perm_post_review` | cuts, the finishing path, cut notes, transcripts, versions, review links and comments, deliverables, campaigns |
| `20261130100600_perm_money_casting_paperwork` | budget halves cleaned, timesheets guard, every casting table, signing requests, `void_signing`, hiring (`jobs`, `respond_to_application`) |
| `20261130100700_perm_project_setup` | brief, brand kit, references, settings, phases, production records through kinds, links, entities, activity audience, project channels, credit requests, castings read; drops `can_shape_project` and `is_project_member` |

**Rollback:** each step is a migration, so a forward migration can restore the previous policies from the earlier files. Per person, the owner can grant any capability at once (crew card, or the "Ask the owner" request).

---

## 10. Left out on purpose (BACKLOG)

- **Department scoping inside an area** (a gaffer sees only lighting's budget lines; a costume designer tags only wardrobe): needs a department key on budget lines and breakdown categories.
- **Viewer presence on the script channel**: a viewer can join and read the live script but cannot send, so their cursor does not show. A separate presence-only topic would allow it.
- **Per-row "assigned to me" writes** (ticking a to-do assigned to you without `project.contribute`): not needed while every contributor holds it.


## 10. Port to today's main (2026-12-28)

Measured against `origin/main` at `e35216f`: the branches sit 952 commits behind, a merge leaves 25 files in conflict, and main has gained 94 migrations with 314 `CREATE POLICY` lines since Nov 30, all still on `can_access_project` / `can_shape_project` / today's `has_capability`. The seven Nov 30 migrations cannot be replayed: they were written against Nov 30's policy names and assume site data was not live ("templates and overrides are rebuilt"), which is no longer true. So the port is a rewrite in this order, each slice its own PR with owner, crew and outsider tests:

1. **Inert foundation (additive, drops nothing).** `tier_capabilities`, `internal.member_has_capability`, `internal.can_write_script`, `internal.require_capability` (on the definer allowlist), and the nine new catalogue keys. Not visible yet: the override editor and `my_capabilities` must not offer a key no rule reads (RULES 1), so the keys either wait for slice 2 or are filtered from the interface until their area moves.
2. **Switch `has_capability` to `member_has_capability`** (adds the tier templates). This widens access where a tier grants something (contributors gain `project.contribute`, leads `crew.hire`), so it ships with the persona matrix and the owner's look at who gains what.
3. **Area by area** (script and story, scenes and breakdown, schedule, media, post and review, money/casting/paperwork, project setup), each one rewriting that area's current policies *including* the tables added since Nov 30 (agents, sandboxes, intake and sparks, media versions, project items, events, boards and pins, the Lounge). Each slice drops and recreates policies, so each needs the owner's yes before it is applied (CANON §8 U1).
4. **The pieces that delete or drop:** replacing the catalogue (`DELETE FROM capabilities` / templates / overrides, and `media.approve` folding into `media.curate` and `review.approve`), the `production_records_kind_check` swap for `production_record_kinds`, `project_crew.status NOT NULL`, and dropping the owner checks the capabilities replace. Overrides now hold real choices, so a migration maps them, never wipes them. Owner's yes first.
5. **Interface:** the role mirror (`lib/roles`), the access map and its coverage test, and the permission name in refusals (`hint 'capability:<key>'`), ported from the branch commits `b02c8253`, `4785862c`, `4049bf9a`.

Nothing of the Nov 30 branches is deleted; this section is the map for carrying it.
