-- Brief & guide redesign, Slice 4: a format can add stages inside the five shared phases, closed by milestones of its own.
-- `stages` is an ordered list of {id, label, phase, milestones}: an anime's storyboard, layout, animation, finishing and
-- compositing. The five phases stay as they are (the project's status, its phase signals and every CHECK on them are
-- untouched); the app reads the stages from the formats list, as it does the approval gates, and shows the current one as the
-- phase's sub-state. A format with none is as it was. Anime and Animation also get their own kinds, an episode and a cut, whose
-- statuses the milestones read (lib/os/rules/milestones).

ALTER TABLE public.project_formats
  ADD COLUMN stages jsonb NOT NULL DEFAULT '[]'::jsonb
  CONSTRAINT project_formats_stages_check CHECK (jsonb_typeof(stages) = 'array' AND jsonb_array_length(stages) <= 12 AND pg_column_size(stages) <= 6000);

UPDATE public.project_formats SET
  stages = '[
    {"id":"storyboard","label":"Storyboard","phase":"pre-production","milestones":["anim-board"]},
    {"id":"layout","label":"Layout","phase":"pre-production","milestones":["anim-layout"]},
    {"id":"animation","label":"Animation","phase":"production","milestones":["anim-keys","anim-inbetween"]},
    {"id":"finishing","label":"Finishing","phase":"post-production","milestones":["anim-colour"]},
    {"id":"compositing","label":"Compositing","phase":"post-production","milestones":["anim-composited"]},
    {"id":"delivered","label":"Delivered","phase":"delivery","milestones":["anim-delivered"]}
  ]'::jsonb,
  kinds = '[
    {"kind":"episode","label":"Episode","plural":"Episodes","fields":[
      {"key":"status","label":"Status","type":"select","options":["Scripting","Storyboard approved","Animating","Finishing","Delivered"]},
      {"key":"notes","label":"Notes","type":"longtext"}]},
    {"kind":"cut","label":"Cut","plural":"Cuts","fields":[
      {"key":"status","label":"Status","type":"select","options":["Boarded","Laid out","Keyed","In-betweened","Coloured","Composited"]},
      {"key":"episode","label":"Episode","type":"text"},
      {"key":"notes","label":"Notes","type":"longtext"}]}
  ]'::jsonb
WHERE name IN ('Animation', 'Anime');
