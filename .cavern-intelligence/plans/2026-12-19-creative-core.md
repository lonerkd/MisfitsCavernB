# The creative core: the Cavern for every kind of creative work (BACKLOG 3.80)

> **Canon (2026-12-26):** this plan is a design record. What is decided, what comes next and in what order live in [CANON.md](../CANON.md); where they disagree, the canon wins.

Owner, 2026-12-19: "the cavern needs to BE the peak, even before we get there, it's the creative space for any and all creative to go to work on any part and all the hardest of a creative project of any kind". Film is the deepest example, because it "almost encapsulates all (a lot) of creative forms and their intricate structure in a masterful level of narrative storytelling", but it is the richest case, not the frame. Same day: "let's get started building the whole of it asap, we do it all today, big big batches".

This plan supersedes the framing of [2026-11-22-play-and-everything-app.md](2026-11-22-play-and-everything-app.md) (3.54) and builds on [2026-12-05-project-os.md](2026-12-05-project-os.md) (3.63), whose packs, open kinds and rules-as-data are the machinery this needs. Owner decisions in `STATE.md` stand unless the questions below name one.

## The idea in four lines

1. **Every project gets one creative core**: things (any kind), documents, the Library and the canvas, links, people, the Path, the channel, money and paperwork.
2. **A pack adds a form's depth**: its kinds, words, stages, tools, rules, structures and deliverables. Film is the richest pack (core + story + production), not the shape of the core.
3. **Three layers, not one film stack**: the core (every project), the **story layer** (characters, world, structure, scenes as units: film, books, games, fiction podcasts), the **production layer** (schedule, call sheets, departments: anything shot on a set). A project takes the layers its pack declares.
4. **Film loses nothing.** Ids stay the storage format (phase ids, view ids, entity kinds, tables); only labels and what shows come from the pack, and the film pack's values are today's values, pinned by a test.

## Where the code assumes film today (measured on `main` `cda177a`)

| Area | What it assumes | Where |
|---|---|---|
| Phases | Five fixed ids, DB check limits skips to the middle three, default labels Development…Delivery | `lib/os/phases.ts`, `project_formats` (`20260927030000`) |
| Studio | Seven sections in film job order (Write, Library, **Prep, Shoot, Post**, Release, Office), 45 Production views (catering, permits, camera report…), shown to every pack | `lib/os/studio-sections.ts`, `lib/os/progress.ts` (`PRODUCTION_VIEW_*`) |
| Graph | `entities.kind` built-ins are film (scene, character, location, shoot_day…) | `20261029000000_entities_and_links.sql`, `lib/os/kinds.ts` `BUILT_IN_KINDS` |
| Packs | Built-in kinds exist only for podcast, documentary and game; music, writing, design, content have none | `lib/os/kinds.ts` `packOf` |
| The brain and the Guide | Needs are scenes, budget, paperwork, staffing; 73 Guide steps follow a film shoot | `lib/brain/needs.ts`, `lib/os/rules/*`, `lib/guides/steps.ts` |
| References | The reference search is film titles and videos | `lib/references/films.ts`, `videos.ts` |
| Crafts | Departments are film crew | `public.crafts`, `lib/crafts/core.ts` |
| Words | "production suite for independent filmmakers" in metadata, landing, OG image, shared page, privacy; welcome says "Planning the shoot", "Meet filmmakers"; Home says "Crew open to work"; the title placeholder names one of the owner's own projects | `app/layout.tsx`, `app/(suite)/page.tsx`, `components/landing/Hero.tsx`, `app/(suite)/opengraph-image.tsx`, `app/(suite)/welcome/page.tsx`, `components/home/SignedInHome.tsx`, `app/(public)/shared/[token]/page.tsx`, `README.md` |

**Already general, build on it:** `entities`/`links`; `project_items` with typed and free fields (`20261206000100`); packs that compose and stages that adapt (`lib/os/packs.ts`, `lib/os/stages.ts`); rules and formats as data (Admin › Path, Admin › Formats); the Notes format (`phased: false`); mood boards; the Library; eight ScriptOS readers (screenplay, treatment, podcast, doc-outline, game-script, copy, video-script, prose); story structures and the story interview (`lib/story`); comparing versions; review links for scripts; the Lounge, Spotify, portfolio.

**Not built from the Nov 22 plan:** the canvas, tangents, project-aware search, the map. (The free project, slice 1, and the parity pass, slice 6, are built.)

## What makes a pack real

A pack is real when a practitioner of that form would recognise every part of it. A renamed film tool fails the test. Each pack ships all seven:

1. **Kinds** with fields and statuses in the form's own words (music: track, session, collaborator, release).
2. **A document reader** for its working text (lyrics with sections for music, chapters for a book, a brief for design).
3. **Stages and milestones** that prove progress in that form (music: written, demoed, recorded, mixed, mastered, split sheet signed, distributed).
4. **Tools**: which core tools it uses, which film tools it borrows under its own name only where the work is truly the same (a session schedule is a schedule; a call sheet is not), and the one or two it needs of its own.
5. **Structures** for the hard part (song forms, chapter arcs, level flow, episode formats).
6. **Deliverables** with real specs (a streaming master's loudness and format; a print-ready file).
7. **People**: its crafts in the crafts list, so Jobs, the portfolio and crew suggestions work for it.

## Owner decisions (decided 2026-12-19, do not reopen)

Peter, 2026-12-19: "I agree with our picks." All eight suggested answers are now decisions.

1. **Stage words outside film:** *Idea · Shape · Make · Finish · Share* for every pack that does not name its own; film keeps Development … Delivery.
2. **Forms first:** five new packs, labelled beta: **Music** (single, EP, album), **Book** (novel, nonfiction, comic), **Design** (visual art, brand, illustration), and kinds for the existing **YouTube** and **Blog / Newsletter** formats. Game already has kinds.
3. **Film's tools in other projects:** hidden unless the project adds Film as a companion pack (packs already compose), so a music video can still have call sheets.
4. **The canvas:** it generalises mood boards (one tool, not two).
5. **Tangents:** within one project only, not across projects (cross-project needs its own access design).
6. **"Stuck?" help:** deterministic (prompts, constraints, references from the project); a language model is a later cost decision for Peter.
7. **The line under the name:** "The Cavern: the creative space for every part of any project, the hardest parts included."
8. **Launch gate:** the Dec 5 decision stands: film complete before launch, the other packs ship beta.

## Workstreams to build today

Eight workstreams, each its own thread and PR, with disjoint files. A migration rides solo (RULES 9), so a workstream with two migrations opens two PRs. "Touches" names work that other live threads may have in the same files; check `git log origin/main -- <path>` first.

| # | Workstream | Size | Files it owns | Migration | Depends on | Done when |
|---|---|---|---|---|---|---|
| A | **Words and first impression** | M | `README.md`, `app/layout.tsx` (metadata), `app/(suite)/page.tsx`, `app/(suite)/opengraph-image.tsx`, `components/landing/*`, `app/(suite)/welcome/page.tsx`, `components/home/*`, `app/(public)/shared/[token]/page.tsx`, `app/(public)/u/[handle]/page.tsx`, `components/community/*` (strings), `overview-and-goals.md`, RULES "What this is" | none | decision 7 (the line) | Welcome asks "What are you making?" and starts a pack-shaped first project; its stages read "Just an idea / Making it / Finishing it / Sharing it"; no "filmmaker" or "production suite" outside film contexts (a guard test lists the allowed files); neutral title placeholder. The privacy page's one product sentence changes too (lawyer review still pending, BACKLOG §1). Touches: design-fixes thread |
| B | **The pack-shaped core** | L | `lib/os/phases.ts` (labels), `lib/os/studio-sections.ts`, `lib/os/progress.ts` (labels and visibility only, ids frozen), `lib/formats/*`, `components/formats/*`, `components/studio/StudioSections.tsx`, `app/(suite)/admin/formats/page.tsx` | `project_formats.words jsonb` (stage and section words) and `project_formats.layers text[]` (core, story, production) plus `tools text[]` (views shown); film rows get today's values | decisions 1, 3 | A Music or Notes project's Studio shows only its layers' sections, in its words; Feature renders exactly as today (snapshot test of every label and section); Admin › Formats edits words, layers and tools |
| C | **Five packs** | L | `lib/os/kinds.ts` (built-in kinds), `lib/os/rules/milestones.ts` (pack milestones), `lib/os/deliverable-specs.ts` (music masters, print), `lib/scriptos/reading-format.ts` and the parser's rules for a **lyrics** reader | one data migration: format rows (Music, Book, Design), kinds for YouTube and Blog, brief questions scoped by `ask_when.formats`, non-film crafts and departments (music, writing, design, games, content) | decision 2; B's columns (whichever lands second fills the other's values for the new rows) | Each pack passes the seven-part test above; a new project of each kind opens with its kinds, stages, questions and crafts. Touches: editor-walk thread (`lib/scriptos`) |
| D | **The canvas and tangents** | L | `components/studio/boards/*`, `components/boards/*`, the board lib and queries, a shared entity card | `mood_board_items.entity_id` (any entity or item placed), drawn lines write `links`, groups; `mood_boards.parent_board_id`, `origin_entity_id` for tangents | decisions 4, 5 | Any scene, character, place, item, track, note or person can be placed, linked and grouped; "Branch from here" on any card opens a board seeded with it and its links, with a way back and "Fold back in"; persona test (owner, crew, outsider) |
| E | **Project-aware search and references** | M/L | `lib/search/*`, the search RPC, `components/shell/CommandPalette.tsx`, `lib/references/*` (beyond film: music, art, books via open sources with credit) | a new version of the search function (ranks by the current project, the item you're on, its format and board contents) | D for "Drop on canvas" (a small follow-up once D merges) | One search returns your own notes, items, Library, references, people and jobs together, ranked by context; references fit the pack. Touches: sign-ins/search thread (coordinator routes E there or after it) |
| F | **The map** | M | `components/path/*` (a new map view), a section on `app/(suite)/projects/[id]/page.tsx` | none | reads B's words (no file overlap) | The Path drawn as a map: stages as regions, milestones as places, the tools each unlocks as things picked up, "you are here" from `project_state`; works for phased packs and says nothing for Notes; no streaks or guilt |
| G | **The hard creative parts** | L | `lib/story/*` (structures and the interview per pack: song forms, chapter arcs, level flow, episode formats), `components/story/*`, new `lib/craft/unstuck.ts` and its panel | none | C's pack ids | Structure pickers and the interview offer the pack's own forms; "Stuck?" on any item gives deterministic help: a constraint, three references from the project and the Library, the question the form asks at that point, and a part of the project the Path says is ready instead |
| H | **Feedback and iteration on anything** | M | the review-link code and `item_versions` (now script-only), version compare for items and boards | review links and versions for any entity (persona test) | D (boards as a reviewable thing) | A board, an item, a track or a cut can be shared for notes and compared version to version, not only the script (absorbs build-queue item 7 and 3.51's review-beyond-script) |

**Order inside the day:** A, B, C, D and G start at once (no shared files). E starts when the search thread is clear. F starts after B's PR is open (it reads the same words). H starts after D's migration merges. Every PR follows RULES 2: typecheck, lint, test, build, and a browser look for anything a person can see.

## Not doing

A rewrite of the film tools; renaming any id; a second tool beside mood boards; points, badges or streaks; cross-project tangents (decision 5); a language model in "Stuck?" without Peter's yes (decision 6).
