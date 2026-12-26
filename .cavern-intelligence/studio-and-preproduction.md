# The Studio — how it works

> Direction, rulings and the build queue: [CANON.md](CANON.md). This file is the reference for how its system works.

The Studio (`/studio`) is the production workspace: one project at a time, its
library, the screenplay's scenes and their references, production planning,
and what gets shared. The editor (ScriptOS) and the share link read and write
the same data, live.

## 1. Architecture

| Layer | Where | What |
|---|---|---|
| Data access | `lib/studio/api.ts` | `createStudioApi(client)` — every read/write of media, scenes, links, the lookbook. Takes the Supabase client as a parameter, so `tests/integration` runs this exact code as real personas. |
| Live hooks | `lib/studio/index.ts`, `lib/studio/live.ts` | `useLiveRows` (subscribe → load → merge Realtime; reload on reconnect/focus; local writes survive stale reloads), `useProjectMedia`, `useSceneMedia`, `useScriptScenes`, `useSceneIndexSync`, `useSignedUrls` (cached, renewed before expiry). |
| Pure logic | `lib/studio/scene-sync.ts`, `media-kind.ts`, `shoot-days.ts` | Scene alignment, media classification/embeds/upload checks, auto-schedule. Unit tested. |
| Page state | `components/studio/StudioContext.tsx` | One typed provider per project: library, links, scripts, selected script, its scenes, sync state. |
| UI | `components/studio/**`, `studio.module.css` | Six tabs (2026-12-10): Overview · Story (Story / Scenes / Breakdown / World) · Library (References / Mood boards / Sound / Pitch / Promos — the material layer) · Production · Post · Share. Sections are `?section=` addresses (`lib/os/studio-tabs.ts`); old tab addresses rewrite in place, and `/soundtrack` + `/projects/[id]/world` redirect in the proxy (`lib/os/legacy-routes.ts`). `?project=<id>` opens that project once, then leaves the address. |
| Pack shape | `lib/os/pack-shape.ts` (the light read every format list loads: `PackShape`, `readPackShape`), `lib/os/studio-sections.ts` (`toPackShape`, `composeShape`, `shapeShows`, `shapeForProject`), `PackShapeContext` in `components/studio/StudioSections.tsx` | Creative core B (2026-12-19): a format's `layers` (core, story, production), `tools` (empty: every tool of its layers; otherwise exactly these keys, so a pack can borrow one) and `words` (`sections`, `tools`) decide which of the seven sections and their tools a project's Studio shows and what they are called; companion packs add what they show (a film companion brings the set tools back). Ids never change; a link to a hidden tool lands on its section's first shown tool, or Home. Stage words stay in `phase_labels`. Film formats keep the defaults; `lib/os/pack-shape.test.ts` pins every film label. Edited in Admin › Formats. |
| Editor | `components/editor/useEditorScenes.ts`, `SceneReferencesPanel.tsx` | Scene index sync while writing; per-scene references, note and colour in the **Refs** tab. |
| Share | `app/shared/[token]`, `app/m/[id]` | Server-rendered lookbook with link previews; stable permalinks for published files. |

## 2. Scenes follow the screenplay

`public.scenes` holds one row per scene heading of a script. The editor syncs
as you write (debounced); the Studio syncs from the saved text when a script is
opened. `planSceneSync` keeps ids stable through rewrites:

1. LCS on normalised headings — unchanged scenes keep ids when others move.
2. In each gap, old/new scenes pair in order by heading similarity — an edited
   heading keeps its id.
3. Still-new headings revive a removed scene with the same heading.
4. The rest are new; unmatched old scenes are soft-removed (`removed_at`).

`sync_script_scenes(script, base_ids, plan)` applies a plan atomically under an
advisory lock and rejects a stale plan (40001) — the client re-plans. Script
fields are only written by the sync; people own `note`, `color`, `shoot_day`,
`status`. Scripts outside a project have no index (the editor keeps their
notes/colours on the device and moves them in when the script joins a project).

The plan's types (`lib/studio/scene-sync.ts`) are derived, not hand-written:
`ParsedSceneInput` from the parser's `Scene`, `IndexedScene` and `ScenePlanRow`
from the generated `scenes` row — so a renamed or retyped column breaks the
compile, and the plan goes to the RPC as `Json` without a cast. What crosses
the boundary: heading, location, time of day (`UNKNOWN` → `DAY`), the cast as
comma-joined text (the parser strips commas from names, so the
`scenes_link_cast` trigger's split is safe) and eighths as `N/8 pg`. The
parser's printed scene number (`12A`) is not stored — `scene_number` is the
position.

## 3. Library and references

**Sound** (Library > Sound, `?section=sound`, `components/audio/SoundRoom.tsx`, loaded when the section opens): the whole Sound room that used to be `/soundtrack` — Spotify connect/search (Find, `&sound=search`, script-mood fill, per-scene find, tag-to-scene), the scenes timeline (`&sound=scenes`), the project's sound library (`&sound=library`), the deck. It works on the Studio's open project (handed in as a prop), carries no phase lock, and notes projects keep it beside References and Mood boards. The Library header leads; the room has no page header or presence line of its own (the Studio names the place: `studio:library:sound`).

**Mood boards** (Library > Mood boards, `components/studio/boards/BoardsPanel.tsx`): boards as objects of their own, unlimited per project, with a type (free, character, location, tone, colour; a type starts the board with note cards to fill in). A card is a library item or a note; drag it (or arrow keys, Shift for bigger steps), resize it (small, medium, large), bring it to front, edit a note (double click or Enter), remove it. Moves, resizes and note edits go on the suite's undo (Ctrl/Cmd Z outside a text box). The colours on a board are read from its images in the browser (`dominantColours`); Print / PDF opens a printable page of the board (`lib/studio/boards-print.ts`). The pure parts are in `lib/studio/boards.ts`. **Share link:** a Share link button (people who shape the project) makes a link to one board, `/b/<token>` (`app/(public)/b/[token]/page.tsx`), readable by anyone holding it: the cards, notes and the images on that board, nothing else of the library or project. Copy, New link (the old address stops at once) and Stop sharing (closes it at once); a stranger with a wrong or closed link sees "This board isn't shared". Link previews carry the board's name; the page is unlisted (`noindex`). **Expiry, preview, pins, access (2026-11-27):** a new link can be set to never expire or to end in 1, 7 or 30 days, and the Share panel changes it later (`setBoardShareExpiry`); an expired link answers like an unknown one (page, data and images). A link preview image (`app/(public)/b/[token]/opengraph-image.tsx`: name, project, counts, up to four images; plain suite card for a closed or expired link). **Pin a note** puts a numbered pin on a spot of a card (percent of the card), listed under the board with edit and remove, live for the crew, shown on the shared page with a "Pinned notes" list (`mood_board_pins`). **Who can edit** (people who shape the project): everyone on the project edits (default), everyone sees and only leads edit, or only leads see and edit (`mood_boards.access`; the panel turns read-only for others). **Search and slideshow:** a board has a search field (`/` focuses it from anywhere in the boards; Enter / Shift+Enter or the arrow buttons step through the matches, each match is scrolled to and focused; Esc or Clear empties it). A card matches when every word is on it: a note's text, an item's title, its notes (a credit), its tag, its source's host or its kind; accents and case do not matter. Matches are highlighted, the other cards are hidden while a search is on, and a count says how many (`lib/studio/board-search.ts`). **Slideshow** (Studio and the shared page, `components/boards/BoardSlideshow.tsx`, loaded when first opened): one card at a time in reading order, images and notes shown, video, audio, PDF and link items as a title with an Open link; arrows or swipe move, Space plays and pauses (3 / 5 / 10 s, off by default, stops on the last), Esc closes and returns focus; "3 of 12" and a live region announce the item; no animation under reduced motion. The shared page builds its slides from what `get_shared_board` already returns (`sharedSlides`), nothing more. **The canvas (2026-12-19, BACKLOG 3.80 D, `20261219081500`):** a board is the project's canvas. **Add from project** places any thing the project keeps (a scene, a character, a place, a day, a task, a document, a margin note, a project item such as a track or a guest; library items keep their own picker), **Add a person** places someone on the project (`components/boards/ThingCard.tsx` draws both faces; double-click or Open card opens the full card). **Link two cards** (click one, then the other) writes a link of the project, and every link whose two ends are on the board is drawn as a line (`components/studio/boards/CanvasLayers.tsx`; dashed for a mention); the selected card lists its links with a remove each, so nothing needs a pointer. **Frames** (`mood_board_groups`) are labelled regions: drag a frame's name to move it with its cards, its corner to resize it, double-click (or Enter) to rename; a card dropped inside joins it. **Branch from here** (a selected card, its island actions, or the open card's header) starts a board seeded with that thing in the middle and what it links to around it (`branchSeed`); a branch keeps its board's access, shows a trail back (`trailOf`), the thing it came from, and **Fold back in** copies the cards the parent does not have yet onto it (`foldPlan`) and marks the branch folded (it can be reopened). The tabs list only boards nobody branched from; `?board=<id>` opens one board (`lib/studio/canvas-nav.ts`). Within one project only. **Drop on canvas** (2026-12-19, 3.80 E): the ⌘K search puts a found thing or Library item of the open project on one of its boards (`placeOnBoard`, the next free spot of what is on it now). The pure parts: `lib/studio/canvas.ts`; reads and writes: `lib/studio/canvas-api.ts`.

- Uploads: private `project-media` bucket, `<project>/<media id>/<file>`,
  50 MB, images/video/audio/PDF. Upload first, then the row; a failed row
  removes the file. Delete removes the row, then the file.
- Links: YouTube/Vimeo play inline (privacy-friendly embeds); image/video/audio
  URLs render directly; anything else is a link card. Only http(s).
  Pasting asks `GET /api/links?url=` first (`lib/integrations/links.ts`,
  unit-tested; rate-limited, keyless): a YouTube/Vimeo video comes in under its
  real title with "By <channel>" in the notes (oEmbed, rebuilt from the video
  id — the pasted address itself is never fetched); a public Pinterest board
  (`pinterest.<tld>/<user>/<board>/`) offers its latest pins (its RSS feed, up
  to 50, `i.pinimg.com` images at 564px, the pin page in the notes) as image
  items on a board named after it. Anything else, or no answer, adds as before.
- Find references (Library § Find, `?section=find`): image search (Openverse,
  or Wikimedia Commons when Openverse can't answer, with More for the next
  page), a Wiki search (Wikipedia articles, kept as links with their first
  lines), books (Open Library), public-domain art (the Art Institute of Chicago),
  clips and videos, and film search (Wikidata) with the film's stills as a step of its own.
  The project's form orders them (`lib/references/for-pack.ts`: a book leads with books,
  a film with films); `?find=<search>&q=<words>` opens one, as the ⌘K palette does;
  results are added as links with creator and source kept in the notes for
  credit, a still also naming its film, on the film's board.
- Add link reads what a link is (`/api/links`): a video's title, a Pinterest
  board's pins, a single pin as its picture, a Wikipedia article's summary,
  or any article's own title, description and site, kept in the notes.
- Paste: an image or a single link pasted on References (not into a field or
  a dialog) is kept like a dropped file or an added link (`lib/studio/paste.ts`).
- Pitch board: Library § Pitch holds the deck and the pitch board editor
  (`components/studio/pitch/PitchBoard.tsx`), a portfolio piece per person;
  `/projects/[id]/pitch` redirects there.
- Crew can add, edit titles/boards/notes, and delete what they added; only the
  owner deletes others' items or decides what is published.

## 4. Sharing

Visibility (owner only): Private · Team · Anyone with the link · Public.
Viewers of the link see title, logline, creator, and **published** items
grouped under their scenes — never notes. Public projects' published media also
appear in the Showcase. Switching back to Team/Private closes the link at once
(nothing is cached). Published uploads have stable `/m/<id>` permalinks, used by
pitch boards and portfolios.

## 5. Production

- **Breakdown** (`BreakdownView`, data in `lib/breakdown`): tagged in the
  script (ScriptOS tag mode), priced and sourced here — by category or as
  per-scene breakdown sheets; element card (status, cost, owner, notes);
  **Categories & rates** edits the project's categories (name, colour, order,
  unit cost — data, never code). **Push to budget** writes one
  `Breakdown · <category>` budget line per costed category
  (`breakdown.syncBudget`: updates in place, removes stale lines, leaves other
  lines alone); the project page's budget panel does the same. Printable
  breakdown sheets. No hardcoded rates remain.
- **Readiness** (`ReadinessView`, `lib/studio/readiness.ts`): can we shoot
  it? Every scene checked against cast (character_castings), breakdown
  (tagged, all elements ready), shots planned, a dated shoot day, and
  references (optional) — read from the data, never ticked. Grouped by shoot
  day; the next day to prepare; "what unblocks the most" across all scenes;
  every blocker links to where it's fixed. Live (castings are in Realtime).
- **Schedule** (`StripboardView`, `lib/studio/stripboard.ts`): shoot days as
  columns, scenes as strips in the industry colours (INT/EXT × DAY/NIGHT);
  drag between days or Alt+←/→; Earlier / Later on a day swaps its scenes and draft call sheet with the neighbouring day (`studio.moveShootDay` → `move_shoot_day`; dates stay with the day numbers, a sent day never shifts); each day shows pages against the project's
  day length (`settings.dayLengthEighths`, owner-set), company moves (more
  than one location), cast called; status dot planned → shot → wrapped;
  auto-schedule (`packShootDays`) at the day length; Day out of days;
  print. **Sides** (the call sheet's Sides button; `lib/film/sides.ts`, `sides-print.ts`): one printed page per called actor with lines that day — the day's scenes in shooting order, the actor's own cue and speeches highlighted, from the script's saved text. Call sheets (saved per shoot day: date, calls, wrap, address,
  weather, notes, per-person call times — `call_sheets`, `call_sheet_calls`);
  the board shows each day's call-sheet date.
- **Shot list**: per scene in Scenes (`shots`); also created by "Shot" margin
  notes in ScriptOS (`add_script_annotation`).
- **Story**: beat board. **Characters** is its own Story section
  (`?tab=story&section=characters`, owner 2026-12-11): the character bible
  with a look-board per character (`character_media`), a jump filter for a
  long cast, compare and insights; the Story landing keeps only the door.
- **Crew** (`CrewView`): who is on the project, crafts and rights, presence,
  recruiting. Casting left it 2026-12-05 (owner: Cast is casting, Crew is people).
- **Cast** (`CastBreakdownView`, titled Cast): casting's one home: each character with who
  plays them, scenes and shoot days, then the Casting Board (candidates,
  auditions, casting a person).

- **Continuity** (`ContinuityView`, `lib/film/story.ts`, `continuity.ts`): the film in story order. Story day and time are read from the headings (NEXT MORNING, N DAYS LATER, DAY n, a night then a morning; flashbacks and dreams are off the line) and offered with one button — never forced; a person's edit is confirmed and kept. Per scene, each character's look (`scene_states`, saved on blur); a look that changes inside one story day is flagged.

## 5a. The record-keeping tools (settings-backed)

Eighteen Production views keep a simple list per project (**Wrap** left the list 2026-12-05: its notes are written on each day of the daily Production reports, `lib/studio/daily-reports.ts` joins the call sheets and the `wraps` records one row per shoot day, and the old records stay where they were; **Permits** left it the same day: the Permits view is Paperwork narrowed to permit documents, `PaperworkView only="permit"`, which also offers the unchecked exteriors; the old `permits` records stay and `OlderPermits` copies them in once, marking each `copiedTo`) (the Editorial handoff (items to the editor: version, recipient, due, pending / sent / received, optional scene) and Insurance claims (incident, date, policy, amount, filed / in review / paid / denied; migration `20261108100000`), the Extras (background actors per scene: role, how many, wardrobe, requested / booked / confirmed; migration `20261108090000`) and the Stills log joined 2026-11-08, migration `20261108080000`: scene, subject, frames, photographer, shot / selected / delivered): Camera reports, Comms, Costumes, Director's notebook, Gear, Makeup, Media offload, Purchase orders, Rehearsals, Risk register, Scouting, Script supervisor, Sound reports and VFX (`components/studio/production/*View.tsx`; Safety, Catering, Weather, the shot list and the production report are built separately).

- **Each department's breakdown items** (owner, 2026-12-05): `BreakdownByScene.tsx` reads the breakdown by category (`DEPARTMENT_CATEGORIES`): **Props** lists props, set dressing and vehicles by scene (read-only, status set in the Breakdown); **Costumes** shows the wardrobe and **Makeup** the hair and makeup under "From the breakdown", above their own records.
- **Storage** (2026-11-08): one row per record in `production_records` (`project_id`, `kind` — one of the 21 list names in `lib/supabase/productionRecords.ts` —, the view's own `item_id`, the fields as `data` jsonb of at most 20 kB). The shared hook `useSettingsList(key)` (`components/studio/production/useSettingsList.ts`; Safety uses it too) keeps its old shape (`items`, `save(nextList)`, `remove`) but writes only the records that changed or went, **tells the person when a save fails**, ignores a second click while one is saving, refreshes when anyone else changes the list (Realtime), and asks through `useConfirm()` before a delete. Lists that lived in `projects.settings` were copied across by the migration; settings keeps its old copy and nothing reads it.
- **Who can write**: anyone who can shape the project (the owner and crew with the lead or contributor role) adds, edits and deletes; a viewer and an outsider cannot (`can_shape_project`); anyone who can open the project reads (`can_access_project`). Two people adding at once both keep their record. Persona test: `tests/integration/production-records.test.ts`.
- **Script supervisor's lined script and selected takes** (2026-11-15, no migration): a `scriptNotes` take also holds `shot_id`, `from_line`, `to_line` and `off_camera`; `lib/studio/lined-script.ts` (pure) draws a scene's lined script (coverage per line, the lines no selected take covers) and keeps one circled take per shot; the view lists the takes for the editor and the print sheet has a Lines column.
- **Links to the film graph** (2026-11-08, migration `20261108040000`; [plan](plans/2026-11-08-records-linked-to-the-graph.md)): eight tools carry a scene (Camera reports, Sound reports, Script sup, Director's notebook, VFX shots, Costumes, Makeup, Rehearsals, which takes several) and two a character (Costumes, Makeup). A record links to real rows through two columns, `scene_ids uuid[]` (every id must be a scene of the record's own project, checked by `internal.production_records_links_guard`; a really deleted scene leaves the array through `internal.production_records_unlink_scene`) and `character_id` (a foreign key, `ON DELETE SET NULL (character_id)`). The typed text stays in `data` as a label: the link wins when it resolves (a renumbered scene or renamed character follows), the label shows when it does not, and **a scene not written yet can be a label with no link** (the picker's "Other…"). One picker (`RecordLinks.tsx`: `SceneLinkField`, `CharacterLinkField`, `useRecordTargets`); the pure naming rules are `lib/studio/record-links.ts`. The migration also copied existing text across where unambiguous (a scene number that exists once in the project; a character name that matches exactly). **Where the links show:** the scene passport (`ScenePassport`, on the Scenes tab) has a **Records** chip with the count of linked records, its tooltip naming the tools (`StudioContext.recordsByScene`, live from `production_records`); **the scene's entity card** (flag `entity_cards`) shows the same count as a **Records** fact ("2 camera reports, 1 makeup"; `cardOf`'s `recordsByScene`); Costumes and Makeup add a note under a record whose character is not in a linked scene (`NotInSceneNote`: the scene's cast from `castOf`, the film graph; a scene with no cast known yet is not judged; a report, never a change). Tests: `tests/integration/production-records.test.ts` (links), `RecordLinks.test.tsx`, `ScenePassport.test.tsx`, `record-links.test.ts`, `e2e/records-links.spec.ts`.
- **Printing** (2026-11-08): every record tool has a **Print / PDF** button above it (`PrintRecordsButton`, in the Production tab). `lib/studio/records-print.ts` is the registry (which columns each tool prints, which print in landscape) and the builder on the print kit (`conventions.md` §6a); a record's scene prints as its linked scene numbers when they resolve. The list is read fresh when the button is pressed.
- **Known limits**: Props, Wardrobe… elsewhere and the remaining tools still hold no scene; no per-record history. Tests: `settingsViews.test.tsx` (every view offers its Add form on a project with no records; a refused save says so and keeps the form; a delete asks first) and `useSettingsList.test.tsx`.
- **Two views are not lists**: **Script revisions** reads the locked revisions the editor wrote (`script_revisions`; lock a draft in the editor), read-only, and shows a failed read as a failure. **Day out of days** is the Stripboard's: the same `dayOutOfDays()` engine and the same `DoodTable` (S / W / H / F / SF).

## 5b. On set

- **Studio › Production › On set** (`production/OnSetView.tsx`, logic in
  `lib/studio/onset.ts`): the shoot day for the people on it. It opens on
  today's call sheet (else the next dated day, else the last) with the
  location, planned call/wrap and **your own call time** (`call_sheet_calls`).
- The day's clock is five one-tap stamps — crew call, rolling, lunch, back
  in, wrap (`set_log`, latest stamp wins; tap a stamp to correct it). From
  them: where the day is, time on set (lunch excluded), time to or past the
  planned wrap.
- The day's scenes (`scenes.shoot_day`) with their shots as big Got / Drop
  toggles (`shots.status`); the first shot got starts the scene, "Wrap
  scene" wraps it (`scenes.status`) — the same data the stripboard,
  readiness and milestones read. Scenes, pages and shots meters.
- Continuity per scene (all days): notes with shot, take and a photo taken
  on the phone (uploaded to the library board "Continuity"). Day notes and a
  day's log timeline. Everything is live for the whole crew.
- Tool `onset` (production phase, opens early once there are call sheets).

## 6. Post

- **Cut review** (`post_cuts`, `post_notes`): a cut is a link (YouTube, Vimeo,
  Google Drive, …) or a library video. Notes carry a timecode, department and
  optional scene; anyone on the team resolves them (recorded as themselves),
  only the author edits the text (`internal.post_notes_guard`).
  `components/studio/post/CutPlayer.tsx` reports/sets the playhead for library
  videos (`<video>`), YouTube and Vimeo (their postMessage player APIs) so
  "Now" and click-to-seek work; Drive and other links take typed timecodes.
  Scene cards in Scenes show their open post notes.
- **Cut notes on script lines**: beside the player, `post/CutScript.tsx` shows
  the scene on screen as a script page. It follows the cut when the player
  reports time: `cutMap` in `lib/studio/cutlines.ts` lays the scenes along the
  cut by length (table-read time, else eighths) and pins them where notes
  already say "this moment is scene N". The scene strip jumps to any scene.
  Clicking a line pins the next note to it (`post_notes.line_offset` from the
  heading + `line_text`); without a line, a note is tied to the scene shown.
  `findLine` re-finds the line after edits (same text nearby, or mostly the
  same words). In the editor the notes sit in the right margin on their line
  (`components/editor/CutNoteMarkers.tsx`, live via `useLineCutNotes`), can be
  resolved there, and link back to the moment:
  `/studio?tab=post&project=…&cut=…&t=…` (the Post tab opens even before its
  phase). "In script" on a note opens `/editor?…&note=…`, or goes to the other
  pane in a split screen, on its line with the note open.
- **Transcripts and the paper edit** (`transcript_lines`): a video or audio
  item in the Library has a transcript (`media/TranscriptPanel.tsx`) — pasted
  (SRT, WebVTT, "00:01:23 NAME: …" or plain paragraphs; `parseTranscript` in
  `lib/studio/transcript.ts`), typed against the player (blank time = the
  player's time) or dictated with the browser's speech recognition. Times seek
  the player; the line playing is highlighted. Starring a line sets its
  `paper_order`; Post › Paper edit (`post/PaperEdit.tsx`) orders the selects
  across recordings (`set_paper_edit(project, ids[])`, all or nothing, caller's
  rights), shows the runtime, and copies/downloads it as text. Same access as
  the library; crew remove their own lines, the owner any.
- **Finishing path** (`post_items` with a `step_key`; `lib/os/finish.ts`,
  `post/FinishingPath.tsx`; BACKLOG 3.52): the post stages, then the
  deliverables, per format (`FINISH_PATHS`: a film's picture lock, VFX, sound
  mix, music, colour grade, titles, master, then the picture master, stems,
  subtitles, cue sheet, trailer, key art, stills, press kit, screener; a
  podcast's edit lock, mix, master, episode file, transcript, show notes,
  cover art; a format not named takes the film's; Copywriting, Blog and Notes
  have none). "Set up the path" inserts the format's steps; "Add n missing
  steps" brings back removed ones. What a step needs is the database's
  (`public.post_step_blockers`, SECURITY INVOKER): the steps it follows done,
  a locked cut, its department's open notes, the spotting list approved
  (mix), the cues cleared (music, cue sheet), the VFX shots approved, and its
  file (every deliverable, the mix, the grade, the master: a library item or an
  https link). The trigger `internal.post_items_path_guard` refuses Done until
  that holds, refuses taking the file off a done step, keeps a step's key and
  kind, and stamps `done_at`/`done_by`; `project_progress` counts a step only
  while its proof holds and lists every step with its blockers in `finish`, so
  an unlocked cut or a deleted file shows the step as *Proof gone*. A unit test
  keeps the `after` lists and the file rule in `finish.ts` equal to the
  migration's. Items typed by hand (no key, and every item from before) are
  *Your own items*, ticked by hand as before. Only the project owner removes a
  built-in step, and adds missing ones once the path is set up (the database's
  rule; others see neither control). Anyone on the team may set it up first; after that only the owner does, even when every step was removed (`post_paths` records the first set-up; crew are told why there is no button).

## 7. Advertising and copywriting

An Advertising/Copywriting project is the campaign; each script is a
deliverable. A database trigger creates one deliverable row per script and an
entity with the script's id/title. `deliverables` pins `(script_id, project_id)`
to a script in that same project and stores the piece kind, character/time
limits and editable spoken-word pace. The Share tab's Deliverables panel shows
the latest version state and can send existing drafts together on one review
link. The approval gate waits for every deliverable's latest version to be
sent, client-approved and confirmed by the team.

The `copy` format keeps `scripts.content` as marked text (`# HEADLINE`,
`# VISUAL`, `# VO`, `# SFX`, `# BODY`, `# CTA`). The editor provides picture
and sound fields side by side, counts Unicode characters, estimates spoken
time from VO/body at the deliverable's rate, and checks required/forbidden
phrases. The public review page renders those same sections, without exposing
the project's rules.

The project owner writes and approves brief/brand-guideline references in
`ad_references`; approved references are immutable and can be attached to a
deliverable with a `reference` entity link. The project owner also owns
`brand_rules`; only project shapers can read them. Required and forbidden
literal phrases are checked on each copy draft; tone notes are displayed as
guidance. The feature UI is on for everyone (its `ad_copywriting` flag was retired 2026-11-21). The existing five-phase engine remains: the
client-approval gate sits after Concept & copy and before Production.
`public.campaigns` remains the unrelated Promos distribution plan.

## 8. Tests

- `lib/studio/*.test.ts` — alignment, classification (incl. YouTube/Vimeo/Drive embeds), scheduling, shot numbering, timecodes.
- `tests/integration/{media-library,scene-index,share-lookbook,realtime,activity-feed,production-records,post-production,cut-note-lines,transcripts,privacy}.test.ts`
  — personas through PostgREST/Storage/Realtime/RLS.
- `e2e/studio-journey.spec.ts` — real browser, local stack: upload → link to a
  scene → editor → publish → logged-out share link → revoke → live crew sync.
  Runs in the CI `database` job.
