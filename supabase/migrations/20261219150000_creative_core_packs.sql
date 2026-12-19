-- The creative core's first packs (BACKLOG 3.80, plan 2026-12-19-creative-core.md, workstream C): Music, Book and Design, beside
-- the kinds the YouTube and Blog / Newsletter formats gain in the app. Film is the richest pack, not the frame: each new pack names
-- its own stages, skips the film milestones its work does not have, asks its own brief questions and brings its own crafts.
--
-- 1. Scripts and formats may be written as lyrics (the lyrics reader, lib/scriptos/parser.ts: a song's parts are its sections).
-- 2. Three format rows. Their kinds, their own milestones, their finishing path and their file checks are the app's
--    (lib/os/kinds.ts, lib/os/rules/milestones.ts `formats`, lib/os/finish.ts, lib/os/deliverable-specs.ts); here are what an admin
--    edits in Admin > Formats: the words for the stages and the film milestones each one skips, and the Studio's shape (the
--    `layers` and `words` columns of 20261219120000_pack_shaped_core, which this migration follows): Music and Design take the
--    core only, so Post shows only the finishing path; Book takes the story layer too (characters, the beat board, the world).
--    `Other` moves after them.
-- 3. The brief: the film-only questions (camera, set, frame, dailies, finishing…) are not asked of the new packs, and each pack
--    gets the questions its work turns on (a single or an album; a novel or a comic, an agent or self-publishing; a brand or a poster).
-- 4. Crafts for music, books, design, games and content, so Jobs, the portfolio, crew suggestions and the milestones' "who usually
--    does it" work for them. The Other and Outside groups move to the end so each department stays one group in list order.
--
-- Catalogue data and two CHECK constraints only: no table, policy or function changes. Re-running it changes nothing. It needs
-- 20261219120000_pack_shaped_core applied first (the layers and words columns).

ALTER TABLE public.scripts DROP CONSTRAINT scripts_format_check;
ALTER TABLE public.scripts ADD CONSTRAINT scripts_format_check
  CHECK (format = ANY (ARRAY['screenplay', 'teleplay', 'stage-play', 'treatment', 'podcast', 'doc-outline', 'copy', 'video-script', 'prose', 'game-script', 'lyrics']));

ALTER TABLE public.project_formats DROP CONSTRAINT project_formats_script_format_check;
ALTER TABLE public.project_formats ADD CONSTRAINT project_formats_script_format_check
  CHECK (script_format IN ('screenplay', 'teleplay', 'stage-play', 'treatment', 'podcast', 'doc-outline', 'copy', 'video-script', 'prose', 'game-script', 'lyrics'));

UPDATE public.project_formats SET position = 20 WHERE name = 'Other';

INSERT INTO public.project_formats (name, blurb, icon, script_format, phase_labels, skip_phases, skip_milestones, approval_gates, position, layers, words) VALUES
  ('Music', 'A single, an EP or an album: write it, demo it, record it, mix and master it, release it.', 'music', 'lyrics',
    '{"development": {"label": "Writing", "abbr": "WRITE"}, "pre-production": {"label": "Demo", "abbr": "DEMO"}, "production": {"label": "Recording", "abbr": "REC"}, "post-production": {"label": "Mix & master", "abbr": "MIX"}, "delivery": {"label": "Release", "abbr": "OUT"}}',
    '{}', '{logline,script,characters,beats,breakdown,lock-script,locations,permits,casting,casting-complete,shots,budget,budget-approved,schedule,call-sheet,wrap-first,wrap-all,tasks,cut,notes,notes-resolved,cut-locked,pipeline,deliverables,festival}', '{}', 15,
    '{core}', '{"sections": {"post": "Finish", "release": "Release"}}'),
  ('Book', 'A novel, a nonfiction book or a comic: the idea, the outline, the draft, the edit, publishing.', 'book-open', 'prose',
    '{"development": {"label": "Idea", "abbr": "IDEA"}, "pre-production": {"label": "Outline", "abbr": "PLAN"}, "production": {"label": "Draft", "abbr": "DRAFT"}, "post-production": {"label": "Edit", "abbr": "EDIT"}, "delivery": {"label": "Publish", "abbr": "OUT"}}',
    '{}', '{script,crew,breakdown,lock-script,locations,permits,casting,casting-complete,shots,budget,budget-approved,schedule,call-sheet,wrap-first,wrap-all,tasks,cut,notes,notes-resolved,cut-locked,pipeline,deliverables,festival}', '{}', 16,
    '{core,story}', '{"sections": {"write": "Manuscript", "post": "Finish", "release": "Publish"}}'),
  ('Design', 'Visual art, a brand or an illustration: the brief, concepts, the design, rounds of revision, the handoff.', 'palette', 'treatment',
    '{"development": {"label": "Brief", "abbr": "BRIEF"}, "pre-production": {"label": "Concepts", "abbr": "IDEAS"}, "production": {"label": "Design", "abbr": "MAKE"}, "post-production": {"label": "Refine", "abbr": "REFINE"}, "delivery": {"label": "Handoff", "abbr": "OUT"}}',
    '{}', '{logline,script,characters,beats,crew,breakdown,lock-script,locations,permits,casting,casting-complete,shots,budget,budget-approved,schedule,call-sheet,wrap-first,wrap-all,tasks,cut,notes,notes-resolved,cut-locked,pipeline,deliverables,festival}', '{}', 17,
    '{core}', '{"sections": {"post": "Finish", "release": "Handoff"}}')
ON CONFLICT (name) DO NOTHING;

-- The film-only questions skip the new packs (kept where the work is the same: a book has a genre, a period and a structure; a
-- record has a sound mix and a release platform). The list is merged, so a format an admin already added stays.
UPDATE public.brief_questions q
   SET ask_when = jsonb_set(q.ask_when, '{not_formats}', (
         select jsonb_agg(distinct f order by f) from (
           select jsonb_array_elements_text(coalesce(q.ask_when->'not_formats', '[]'::jsonb)) as f
           union select unnest(x.add)) u))
  FROM (VALUES
    ('genre', ARRAY['Music', 'Design']),
    ('era', ARRAY['Music', 'Design']),
    ('structure', ARRAY['Music', 'Design']),
    ('target_runtime', ARRAY['Book', 'Design']),
    ('shoot_days', ARRAY['Music', 'Book', 'Design']),
    ('style', ARRAY['Music', 'Book', 'Design']),
    ('capture', ARRAY['Music', 'Book', 'Design']),
    ('locations', ARRAY['Music', 'Book', 'Design']),
    ('needs', ARRAY['Music', 'Book', 'Design']),
    ('frame_rate', ARRAY['Music', 'Book', 'Design']),
    ('dailies', ARRAY['Music', 'Book', 'Design']),
    ('music', ARRAY['Music', 'Book', 'Design']),
    ('sound_mix', ARRAY['Book', 'Design']),
    ('aspect', ARRAY['Music', 'Book', 'Design']),
    ('finishing', ARRAY['Music', 'Book', 'Design']),
    ('platforms', ARRAY['Book', 'Design']),
    ('access', ARRAY['Music', 'Design'])
  ) AS x(key, add)
 WHERE q.key = x.key;

INSERT INTO public.brief_questions (key, phase, label, hint, kind, options, unit, min_value, max_value, ask_when, position) VALUES
  ('release_type', 'development', 'What you’re making', 'How many songs, and how it goes out.', 'one', '[
    {"id":"single","label":"A single","hint":"One song, maybe with a B-side"},
    {"id":"ep","label":"An EP","hint":"Three to six songs"},
    {"id":"album","label":"An album","hint":"Seven songs or more","implies":{"crafts":["Mixing engineer","Mastering engineer"]}}
  ]', NULL, NULL, NULL, '{"formats":["Music"]}', 7),
  ('music_genre', 'development', 'Sound', 'Where it sits, so references and collaborators fit.', 'many', '[
    {"id":"hiphop","label":"Hip-hop"},{"id":"rnb","label":"R&B"},{"id":"pop","label":"Pop"},{"id":"rock","label":"Rock"},
    {"id":"electronic","label":"Electronic"},{"id":"indie","label":"Indie"},{"id":"afrobeats","label":"Afrobeats"},{"id":"latin","label":"Latin"},
    {"id":"country","label":"Country"},{"id":"folk","label":"Folk"},{"id":"jazz","label":"Jazz"},{"id":"gospel","label":"Gospel"},
    {"id":"classical","label":"Classical"},{"id":"experimental","label":"Experimental"}
  ]', NULL, NULL, NULL, '{"formats":["Music"]}', 8),
  ('recording_setup', 'pre-production', 'Where you’ll record', 'It decides who you need in the room.', 'one', '[
    {"id":"home","label":"At home","hint":"Your own setup"},
    {"id":"studio","label":"In a studio","implies":{"crafts":["Recording engineer"]}},
    {"id":"mixed","label":"Both","hint":"Demos at home, the takes in a studio","implies":{"crafts":["Recording engineer"]}},
    {"id":"live","label":"Live","hint":"Recorded at a show","implies":{"crafts":["Recording engineer"]}}
  ]', NULL, NULL, NULL, '{"formats":["Music"]}', 17),
  ('distribution', 'delivery', 'How it gets out', 'Who puts it on the streaming services and stores.', 'one', '[
    {"id":"distributor","label":"A distributor","hint":"DistroKid, CD Baby, TuneCore and the like"},
    {"id":"label","label":"A label"},
    {"id":"direct","label":"Direct","hint":"Bandcamp, your own site"},
    {"id":"unsure","label":"Not decided yet"}
  ]', NULL, NULL, NULL, '{"formats":["Music"]}', 43),
  ('book_form', 'development', 'What kind of book', 'It shapes the outline and who you need.', 'one', '[
    {"id":"novel","label":"A novel"},
    {"id":"nonfiction","label":"Nonfiction"},
    {"id":"memoir","label":"A memoir"},
    {"id":"comic","label":"A comic or graphic novel","implies":{"crafts":["Comic artist","Letterer"]}},
    {"id":"stories","label":"Short stories"},
    {"id":"poetry","label":"Poetry"}
  ]', NULL, NULL, NULL, '{"formats":["Book"]}', 7),
  ('target_words', 'development', 'Target length', 'A novel is often 70,000 to 100,000 words; a picture book far fewer.', 'number', '[]', 'words', 500, 400000, '{"formats":["Book"]}', 8),
  ('book_path', 'development', 'How it gets published', 'An agent and a publisher, or on your own.', 'one', '[
    {"id":"traditional","label":"An agent and a publisher"},
    {"id":"self","label":"Self-publishing","implies":{"crafts":["Book designer","Copy editor"]}},
    {"id":"both","label":"Either, whichever comes first"},
    {"id":"unsure","label":"Not decided yet"}
  ]', NULL, NULL, NULL, '{"formats":["Book"]}', 9),
  ('design_type', 'development', 'What you’re designing', 'It decides the deliverables and who checks them.', 'one', '[
    {"id":"brand","label":"A brand or logo","implies":{"crafts":["Brand designer"]}},
    {"id":"illustration","label":"An illustration","implies":{"crafts":["Illustrator"]}},
    {"id":"poster","label":"A poster or cover"},
    {"id":"packaging","label":"Packaging"},
    {"id":"editorial","label":"A publication or layout","implies":{"crafts":["Book designer"]}},
    {"id":"digital","label":"Screens and social"},
    {"id":"art","label":"Art for its own sake"}
  ]', NULL, NULL, NULL, '{"formats":["Design"]}', 7),
  ('design_output', 'pre-production', 'Where it will be seen', 'Print needs bleed and a PDF; screens need sizes in pixels.', 'many', '[
    {"id":"print","label":"Print"},{"id":"screen","label":"Screens and the web"},{"id":"social","label":"Social"},
    {"id":"merch","label":"Merch"},{"id":"signage","label":"Signs and large format"}
  ]', NULL, NULL, NULL, '{"formats":["Design"]}', 17)
ON CONFLICT (key) DO NOTHING;

UPDATE public.crafts SET position = 180 WHERE name = 'Multi-hyphenate';
UPDATE public.crafts SET position = 181 WHERE name = 'Other';
UPDATE public.crafts SET position = 190 WHERE name = 'Client';
UPDATE public.crafts SET position = 191 WHERE name = 'Investor';
UPDATE public.crafts SET position = 192 WHERE name = 'Distributor or festival guest';
UPDATE public.crafts SET position = 193 WHERE name = 'Press';

INSERT INTO public.crafts (name, department, color, position) VALUES
  ('Author',               'Writing',               '#3b82f6', 24),
  ('Developmental editor', 'Writing',               '#3b82f6', 25),
  ('Copy editor',          'Writing',               '#3b82f6', 26),
  ('Proofreader',          'Writing',               '#3b82f6', 27),
  ('Songwriter',           'Music',                 '#14b8a6', 92),
  ('Record producer',      'Music',                 '#14b8a6', 93),
  ('Recording engineer',   'Music',                 '#14b8a6', 94),
  ('Mixing engineer',      'Music',                 '#14b8a6', 95),
  ('Mastering engineer',   'Music',                 '#14b8a6', 96),
  ('Session musician',     'Music',                 '#14b8a6', 97),
  ('Vocalist',             'Music',                 '#14b8a6', 98),
  ('Graphic designer',     'Design & illustration', '#d946ef', 130),
  ('Illustrator',          'Design & illustration', '#d946ef', 131),
  ('Brand designer',       'Design & illustration', '#d946ef', 132),
  ('Book designer',        'Design & illustration', '#d946ef', 133),
  ('Comic artist',         'Design & illustration', '#d946ef', 134),
  ('Letterer',             'Design & illustration', '#d946ef', 135),
  ('Game designer',        'Games',                 '#84cc16', 140),
  ('Level designer',       'Games',                 '#84cc16', 141),
  ('Narrative designer',   'Games',                 '#84cc16', 142),
  ('Game developer',       'Games',                 '#84cc16', 143),
  ('3D artist',            'Games',                 '#84cc16', 144),
  ('Host',                 'Content',               '#f97316', 150),
  ('Content strategist',   'Content',               '#f97316', 151),
  ('Social media manager', 'Content',               '#f97316', 152)
ON CONFLICT (name) DO NOTHING;
