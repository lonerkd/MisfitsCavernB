# 2026-12-19: the pack-shaped core (creative core B, 3.80)

**Owner asks:** "the cavern needs to BE the peak … the creative space for any and all creative to go to work on any part and all the hardest of a creative project of any kind", and "let's get started building the whole of it asap". Workstream B of [plans/2026-12-19-creative-core.md](../plans/2026-12-19-creative-core.md), on the plan's suggested answers to decisions 1 (stage words outside film) and 3 (film's set tools hidden unless a film companion pack).

## Built

- **Migration `20261219120000_pack_shaped_core.sql`:** `project_formats.layers text[]` (core, story, production; core always there; default all three), `tools text[]` (empty: every tool of the layers; otherwise exactly these keys), `words jsonb` (`{"sections": {...}, "tools": {...}}`). Stage words stay in `phase_labels`, their existing home (one fact, one home). Seeded: Notes, Copywriting, Blog / Newsletter take core; Podcast and Video Game core and story; Podcast, Blog, Copywriting and Video Game name their Post and Release sections; Other gets Idea, Shape, Make, Finish, Share. Every film format keeps the defaults. Existing projects of those formats keep their data; the set tools come back if the owner adds a film format as a companion pack.
- **`lib/os/pack-shape.ts`:** the light half (types, `readPackShape`), so pages that only list formats (`/welcome`, `/projects`) do not load the Studio's tool lists: CI measured `/welcome` 0.1 kB over its line before the split, and the split leaves it lighter than `main`.
- **`lib/os/studio-sections.ts`:** `toolLayer` (by key: the story tools are story; script revisions, money, paperwork, purchase orders, comms, print, the Library, share and the finishing path are core; the rest production), `shapeShows`, `toPackShape` (tolerant), `composeShape` (packs add what they show, the main pack's words win). `sectionTools`, `visibleStudioSections` and `sectionHome` take the shape; a section shows only with a tool in it, and opens on its first shown tool.
- **The Studio page** reads the formats list and the project's companions (`shapeForProject`), provides `PackShapeContext`, and a link to a hidden tool replaces itself with the section's first shown tool, or Home. The rail, the narrow strips, the breadcrumb, and the Write, Post and Production tabs' own rows (Production's "All tools", "Your tools" and "Recently used" included) filter and rename by it.
- **Admin › Formats:** layers, section words, tools one by one (borrowing across layers), tool names (`Schedule = Recording sessions`), and a button for the creative stage words.
- **Tests:** `lib/os/pack-shape.test.ts` (film renders exactly as the shape-less Studio, and a snapshot pins every film section, tool, group and home; music, book, a borrowing podcast, a film companion, notes, tolerant reads, the editor's save), the persona block in `tests/integration/formats.test.ts` (everyone reads; owner and outsider cannot write; core required, unknown layers and non-object words refused).

## Review (RULES 11: rated high, reviewed with the code-review skill)

Fixed: (1) a reshaped pack hid tools its own milestones open (a podcast's or copywriting project's cut and notes milestones opened Cut review): the cut review and paper edit are core now (any finished work can be reviewed with timed notes), Copywriting and Blog / Newsletter drop the story-beats milestone, Video Game keeps every layer (its milestones cast, schedule and plan shots), and `milestonesHiddenBy` guards it in a unit test and over the live rows in the persona test; (2) an old wrap link counted as a hidden tool (`addressToolKey` now follows the Studio's own redirects); (3) the redirect could loop if its target were hidden too (it now falls to Home, fires once per target, and `sectionHome` gets the project's Library list); (4) film formats went through the redirect because their shape was a new object (`isFullShape`); and the hidden tool's body no longer mounts while the address moves. Nits fixed: the layer switches are off while tools are chosen one by one; the missing-column fallback reads only an undefined-column error. Not an issue: the tabs render only inside the Studio page, which provides the shape.

## Decided

- The tool keys (`production:schedule`, `post:pipeline`, `library:boards`, `story`, `world`…) are the shape's vocabulary: they already name each tool in the rail, and no id changed.
- A format not on the list, or the list not loaded yet, shows the whole Studio, never less.

## Not verified

- The fingerprint and `database.types.ts` were written by hand (this container cannot pull the local Supabase images); the constraint and default text was checked against Postgres's own deparse in a rolled-back transaction on staging. CI's `database` job is the check.
- Not looked at in a browser on a real screen.
