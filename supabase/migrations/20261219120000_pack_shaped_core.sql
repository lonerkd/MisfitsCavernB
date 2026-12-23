-- The pack-shaped core (creative core, workstream B; BACKLOG 3.80, plans/2026-12-19-creative-core.md).
--
-- Owner, 2026-12-19: the Cavern is the creative space for every part of any kind of project; film is the richest pack, not
-- the frame. A format (a pack) now says which layers of the Studio it takes, which tools it shows and what it calls them:
--
-- 1. `layers`: core (every project), story (characters, scenes, the world), production (anything shot on a set: the
--    breakdown, the schedule, call sheets, the departments, the day). Core is always there.
-- 2. `tools`: empty means every tool of its layers; otherwise exactly these tool keys (`production:schedule`, `post:pipeline`,
--    `library:boards`...), so a pack can borrow one tool from another layer under its own name.
-- 3. `words`: `{"sections": {"post": "Edit"}, "tools": {"production:schedule": "Recording sessions"}}`. Stage words stay in
--    `phase_labels`, their home since the table began.
--
-- Ids are frozen: the shape only filters and renames what the Studio shows, so every link, milestone and split layout still
-- works. Every film format keeps the defaults (all three layers, every tool, the standard words): Feature renders exactly as
-- before. Reading and writing follow the table's existing policies (everyone reads, an admin writes); nothing else changes.
--
-- The suggested answers to the plan's decisions 1 and 3 (Peter, 2026-12-19: "build it all"): a pack that does not name its
-- stages and is not film says Idea, Shape, Make, Finish, Share (here: Other); film's set tools are hidden from a pack that is
-- not shot on a set unless the project adds a film format as a companion pack (packs compose: `settings.packs`).

ALTER TABLE public.project_formats
  ADD COLUMN words jsonb NOT NULL DEFAULT '{}'::jsonb
    CONSTRAINT project_formats_words_check CHECK (jsonb_typeof(words) = 'object' AND pg_column_size(words) <= 8000),
  ADD COLUMN layers text[] NOT NULL DEFAULT '{core,story,production}'
    CONSTRAINT project_formats_layers_check CHECK (layers <@ ARRAY['core', 'story', 'production'] AND 'core' = ANY (layers)),
  ADD COLUMN tools text[] NOT NULL DEFAULT '{}'
    CONSTRAINT project_formats_tools_check CHECK (cardinality(tools) <= 80);

-- Packs not shot on a set. Their data stays; adding a film format as a companion brings the set tools back. A pack keeps every
-- tool one of its own milestones opens (lib/os/pack-shape.test.ts checks it, and the persona test checks the live rows): the
-- cut review is core, and the story beats milestone, which opens the story layer's structure, is dropped from the two packs
-- that take core alone. Video Game keeps every layer: its milestones still cast, schedule and plan shots.
UPDATE public.project_formats SET layers = '{core}' WHERE name IN ('Notes', 'Copywriting', 'Blog / Newsletter');
UPDATE public.project_formats SET layers = '{core,story}' WHERE name = 'Podcast';
UPDATE public.project_formats
   SET skip_milestones = array_append(skip_milestones, 'beats')
 WHERE name IN ('Copywriting', 'Blog / Newsletter') AND NOT 'beats' = ANY (skip_milestones);

UPDATE public.project_formats
   SET words = '{"sections": {"post": "Edit", "release": "Publish"}}'::jsonb
 WHERE name = 'Podcast';
UPDATE public.project_formats
   SET words = '{"sections": {"post": "Edit", "release": "Publish"}, "tools": {"production:revisions": "Drafts"}}'::jsonb
 WHERE name = 'Blog / Newsletter';
UPDATE public.project_formats
   SET words = '{"sections": {"post": "Finish"}, "tools": {"production:revisions": "Drafts"}}'::jsonb
 WHERE name = 'Copywriting';
UPDATE public.project_formats
   SET words = '{"sections": {"write": "Story", "post": "Polish"}}'::jsonb
 WHERE name = 'Video Game';

-- Decision 1: a pack that is not film and names no stages of its own says the creative words.
UPDATE public.project_formats
   SET phase_labels = '{"development": {"label": "Idea", "abbr": "IDEA"}, "pre-production": {"label": "Shape", "abbr": "SHAPE"}, "production": {"label": "Make", "abbr": "MAKE"}, "post-production": {"label": "Finish", "abbr": "FIN"}, "delivery": {"label": "Share", "abbr": "OUT"}}'::jsonb
 WHERE name = 'Other' AND phase_labels = '{}'::jsonb;
