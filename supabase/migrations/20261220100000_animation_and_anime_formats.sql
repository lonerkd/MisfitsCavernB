-- Brief & guide redesign, Slice 3: Animation and Japanese anime as formats.
-- Content only (formats and brief questions are data): the guide steps, the
-- workflows and the brief's per-format wording are in the app
-- (lib/guides, lib/brief/formats). Slice 4 adds anime's own stages.

INSERT INTO public.project_formats (name, blurb, icon, script_format, phase_labels, skip_phases, skip_milestones, approval_gates, position) VALUES
  ('Animation', 'Drawn, built or modelled: story, boards, design, animation, compositing and the voices.', 'sparkles', 'screenplay',
    '{"pre-production": {"label": "Boards & design", "abbr": "BOARD"}, "production": {"label": "Animation", "abbr": "ANIM"}, "post-production": {"label": "Compositing", "abbr": "COMP"}}',
    '{}', '{locations,permits,call-sheet,wrap-first,wrap-all}', '{}', 10),
  ('Anime', 'The Japanese production line: series composition, e-conte, key animation, finishing and the dub.', 'sparkles', 'teleplay',
    '{"development": {"label": "Composition", "abbr": "COMP"}, "pre-production": {"label": "Boards & design", "abbr": "BOARD"}, "production": {"label": "Animation", "abbr": "ANIM"}, "post-production": {"label": "Finishing", "abbr": "FIN"}, "delivery": {"label": "Broadcast", "abbr": "OUT"}}',
    '{}', '{locations,permits,call-sheet,wrap-first,wrap-all}', '{}', 11)
ON CONFLICT (name) DO NOTHING;

-- The set-bound questions do not apply to a drawn film. The list is merged, so a format an admin already added stays.
UPDATE public.brief_questions q
   SET ask_when = jsonb_set(q.ask_when, '{not_formats}', (
         select jsonb_agg(distinct f order by f) from (
           select jsonb_array_elements_text(coalesce(q.ask_when->'not_formats', '[]'::jsonb)) as f
           union select unnest(ARRAY['Animation', 'Anime'])) u))
 WHERE q.key IN ('style', 'capture', 'locations', 'dailies', 'shoot_days', 'frame_rate');

INSERT INTO public.brief_questions (key, phase, label, hint, kind, options, unit, min_value, max_value, ask_when, position) VALUES
  ('anim_medium', 'development', 'How it’s made', 'The technique decides the crew, the tools and the schedule.', 'one', '[
    {"id":"2d_hand","label":"2D, hand-drawn","implies":{"crafts":["Key animator","In-betweener"]}},
    {"id":"2d_digital","label":"2D, digital","implies":{"crafts":["Key animator","In-betweener"]}},
    {"id":"3d","label":"3D / CG","implies":{"crafts":["VFX artist"]}},
    {"id":"stop_motion","label":"Stop motion","hint":"Puppets, clay or cut-outs shot frame by frame"},
    {"id":"motion_graphics","label":"Motion graphics"},
    {"id":"mixed","label":"A mix of techniques"}
  ]', NULL, NULL, NULL, '{"formats":["Animation","Anime"]}', 7),
  ('anim_shape', 'development', 'What shape it is', 'A short, a series or a feature: the count of episodes or minutes sets the budget.', 'one', '[
    {"id":"short","label":"A short"},
    {"id":"episodes","label":"A series of episodes"},
    {"id":"feature","label":"A feature"},
    {"id":"web","label":"Web episodes"}
  ]', NULL, NULL, NULL, '{"formats":["Animation","Anime"]}', 8),
  ('anim_lead', 'development', 'What leads', 'Whether the story is written first or found in the boards.', 'one', '[
    {"id":"script","label":"Script-led","hint":"Written first, then boarded"},
    {"id":"storyboard","label":"Storyboard-led","hint":"Found in the boards, as many animators prefer"}
  ]', NULL, NULL, NULL, '{"formats":["Animation","Anime"]}', 9),
  ('voice', 'pre-production', 'Voice recording', 'When voices are recorded against the picture.', 'one', '[
    {"id":"prelay","label":"Recorded first, picture follows","hint":"The voices are recorded against the boards and the animators draw to them","implies":{"crafts":["Voice actor"]}},
    {"id":"postsync","label":"Recorded to the finished picture","implies":{"crafts":["Voice actor"]}},
    {"id":"mixed","label":"Both, scene by scene","implies":{"crafts":["Voice actor"]}}
  ]', NULL, NULL, NULL, '{"formats":["Animation","Anime"]}', 16),
  ('anime_run', 'development', 'Broadcast run', 'Seasons are counted in cours, about twelve episodes each.', 'one', '[
    {"id":"one_cour","label":"One cour","hint":"About twelve episodes"},
    {"id":"two_cour","label":"Two cours","hint":"About twenty-four episodes"},
    {"id":"long","label":"A long run"},
    {"id":"ova","label":"OVA or film","hint":"Made for home video or cinema"}
  ]', NULL, NULL, NULL, '{"formats":["Anime"]}', 10)
ON CONFLICT (key) DO NOTHING;
