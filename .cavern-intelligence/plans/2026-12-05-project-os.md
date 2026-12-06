# The Project OS: one brain that runs every project

Owner direction, 2026-12-05: the film graph, the Brief and the phases become **one OS**, "the brain and logic and system for babying the project from start to finish". ScriptOS holds the dense content; the OS turns it into structure, next steps and context for every tool. It must not be film-only or rigidly formatted: fluid projects fit, and a project goes as deep as it needs. The suite supports more than film, **but film must be whole and complete before launch**. Shared copy for the owner: https://claude.ai/artifact/SQsavZ8FTJngVAh14kemWn.

This plan sits on top of, and absorbs the open items of: [film-graph-spec.md](../film-graph-spec.md) (3.18), [project-brief.md](../project-brief.md), [2026-12-04-one-path-brief-and-guide.md](2026-12-04-one-path-brief-and-guide.md) (3.57), the dynamic step config plan, the project brain (`lib/brain`), [2026-11-22-play-and-everything-app.md](2026-11-22-play-and-everything-app.md) (3.54) and [2026-11-22-notification-system.md](2026-11-22-notification-system.md) (3.53). New work on any of those is a slice here.

## What exists (measured on `main`, 2026-12-05)

Five systems, each with its own copy of the truth:

| Part | Where | What it does | Limit |
|---|---|---|---|
| Film graph | `scenes`, `characters`, `project_locations`, `shoot_days` + `entities`/`links` | Typed film rows; anything links to anything | Entity kinds are a fixed DB list of 11 (`lib/film/links.ts` `ENTITY_KINDS` names 8), mostly film |
| Brief | `brief_questions`, `project_brief`, `lib/brief` | Answers shape crafts, categories, channels, pace; reads the script for evidence (`detect`) | A form, not the project's model; film-shaped questions |
| Formats and phases | `project_formats` (16), `lib/os/phases.ts` | Five fixed phases a format can rename or skip | No custom stages; one format per project; Notes turns phases off |
| Signals and milestones | `phase_signals`, `lib/os/progress.ts` | Counts that prove progress | Computed apart from the brain and the Brief |
| Guide | `lib/guides/steps.ts` (73 steps) | Steps per phase with help | Code, not data; many hand ticks |
| Project brain | `lib/brain` (`assemble`, `needs`, `rank`, `cavern`) | One read of what the project needs | Its own rules |
| ScriptOS reader | `lib/scriptos` (the deep brain, 3.21) | Typed lines with confidence and memory | Feeds the graph only through scene sync |

## The design: four layers

1. **Content.** ScriptOS and any other document (treatment, outline, rundown, ad copy, game script) is the dense source; the reader turns it into facts with a confidence and a source.
2. **The graph, one fact store.** Every project is entities, links and facts. Entity kinds come from packs, not a fixed list (film: scene, character, location, shoot day, shot, element; podcast: episode, guest, segment; game: level, quest, NPC; ad: deliverable, brand rule; free: note, file, idea). Each kind has typed fields, and any entity can carry extra fields of its own, so depth needs no schema change. Every fact says where it came from (reader, person, tool); a person's word wins. The typed film tables stay the spine where speed and integrity matter.
3. **Intent (what the Brief becomes).** Goals, deliverables, audience, length, budget, dates and constraints stored as facts: answered, read from the script, or inferred from other tools; asked one at a time when the answer changes something visible (One Path already calls for this).
4. **The engine, one set of rules.** Steps, needs, milestones, implications and warnings are rules over facts; each rule names what it read, so every "do this next" explains itself. One evaluator replaces the five "what next" lists; the output is one Path per project (next step, map, needs, what each tool shows) read by the hub, the island, notifications and every tool.

**Packs** replace formats: a pack declares stages, entity kinds, fields, tools, rules and vocabulary. Packs compose (a feature with a companion podcast is film + podcast); stages adapt per project (skip, rename, add, or none); depth is opt-in (a three-person short sees a short path, a feature unlocks departments as it grows).

## Film must be whole: the launch gate

Slice 0 is [2026-12-05-film-launch-checklist.md](2026-12-05-film-launch-checklist.md): every phase and main role, each line Built / Partial / Missing / Owner with where it lives. The launch waits on that list, each line proven by a spec.

## Slices, in order

| # | Slice | Size | What ships | Done when |
|---|---|---|---|---|
| 0 | Film launch checklist | M | The written list of complete film, with evidence | **Done 2026-12-05** (the checklist file) |
| 1 | One fact read | L | **First step built 2026-12-05:** `lib/os/facts.ts`, one shared read of `project_progress`, `project_context` and the brief answers for the phase panel, the Brief and the brain (a project page went from 9 of those requests to 4), and `FACT_SOURCES`, where every fact of both reads says which read, who makes it and what it means (`locations` is the places list in one and the heading places in the other). **Second step built 2026-12-05:** `public.project_state` (migration `20261205000700`, security invoker): signals, context, brief answers and the graph's counts in one answer; `readState` in `lib/os/facts` is the one client read and `readSignals`, `readContext`, `readAnswers` and `readGraph` all derive from it (a project page now makes 2 of those requests, from 9 at the start); `FACT_SOURCES.graph` says what each count means; a server without the function is read the old way. **Left:** the brain's own inputs (scene bundle, casting, paperwork, money) join the state, and the Guide and the hub's panels take the graph counts instead of counting for themselves | The brain, Guide, Brief and phase panel all read it; no surface computes its own counts |
| 2 | One rule engine | L | Guide steps, brain needs, milestones and brief moves as rules in one evaluator, each explained. Design (shared with the owner 2026-12-05): https://claude.ai/artifact/UWMH9PPFWSSm7kyN3wtaDf. **First step built 2026-12-05:** the condition language (`lib/os/rules/condition.ts`: compare, share, is, in, all, any, not; `factsOf` computes what a rule reads, `explain` the values seen), the 30 milestones as data (`lib/os/rules/milestones.ts`, with who usually does each; `MILESTONES` and `MILESTONE_ROLES` are compiled from it) and the Guide's six self-ticking checks as conditions, so every step is plain data; parity tests over 3,000 projects. **Second step built 2026-12-05:** the brain's needs answer to rules (`lib/os/rules/needs.ts`: 15 readers, each with its label, capability, place and an off switch; list-naming needs stay code readers a rule points at), and each self-ticking Guide step shows "Read from: …" with the values it saw. **Third step built 2026-12-05 (migration `20261205000800`):** `path_rules` and **Admin › Path** (`/admin/path`): an admin edits a milestone's words, who does it and its "done when" (built from pickers, checked before saving), a Guide step's title, hours and words, a need's label and who can act on it, or switches a rule off; the row holds only what differs from the shipped rule and deleting it puts the shipped rule back. The edits ride in `project_state` and are laid over the shipped rules at read time (`lib/os/rules/live.ts`). **Fourth step built 2026-12-06:** "Why this?" on the brain's line on Home (`lib/brain/why.ts`, read off the need's rule: what it read, what it found, why it ranks first, why this viewer sees it). **Left:** adding whole new steps and rules (a new fact or reader is still code), and per-project changes with packs | One "what next" everywhere; a test that every rule names the facts it reads |
| 3 | Intent in context | M/L | Brief questions become intent facts asked when they matter | No question screen; every answer applies at once and can be undone. Design: https://claude.ai/artifact/3iSAn2L9s9Em8krCWxRYth. **First step built 2026-12-06:** the condition language reads brief answers (`answered`, `chose`, `atleast`; `answersOf`, `explainAnswers`), checked before saving. **Second step built 2026-12-06:** each question's place is read off what its options imply (`questionPlaces`), and Crew and Breakdown ask the most useful open question in place, one tap, applied at once, with Undo (`BriefHints`). **Third step built 2026-12-06:** the project page's brief panel is "About this project" (what the Path knows, what you told us), and the brain's open-question need links to the tool where its answer is felt (Crew, Breakdown) instead of the project page. **Fourth step built 2026-12-06:** the ask also appears in Cast (questions about stunts, extras and performer crafts) and in the Lounge rail beneath the suggested channels (the Schedule had it already; `AskPlace` gained `cast`). **Left:** pass the answers to the milestone and Guide evaluators |
| 4 | Packs | L | The 16 formats become packs; film is the full one; packs compose; stages adapt. **First step built 2026-12-06:** a project's own stages (`settings.stages`, `lib/os/stages.ts`): the owner skips a middle phase or renames one on the project page, and it is laid over the format's rules in `readSignals`. Left: pack composition, entity kinds per pack, a pack editor | A project can be film + podcast, skip or add a stage, or have none |
| 5 | Open entity kinds and fields | M/L | Kinds and typed fields from packs, plus free fields on any entity | A podcast episode or a game level is a first-class card with links, like a scene |
| 6 | Content into the graph | M | Treatments, outlines and rundowns feed the graph the way scripts do | A podcast rundown creates its segments and guests |
| 7 | Film gaps from slice 0 | L | Close the launch list (runs beside the rest, film first) | Every launch line has a passing spec |

## Owner calls (decided 2026-12-05)

The owner agreed with all four recommendations: "as long as it's logical and we build truly all roles and their tool kits and wholly, it's cool and the system works".

1. **Rules as data:** a rule or step can be added without a deploy; admins edit them (dynamic step config §7, slice 2).
2. **Crew in the production role tools:** confirmed crew save in their own department's tools (not only the owner).
3. **Launch shape:** film complete; the other packs ship labelled beta.
4. **The name on screen** (left to Claude): the OS's face is **the Path** (what is next, the map, what each tool needs), and the Brief's questions become **About this project** inside it, asked in context (slice 3). Internally it stays the Project OS.
