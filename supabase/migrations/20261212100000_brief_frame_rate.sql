-- "About this project" asks the frame rate (Project OS slice 3 and film launch, BACKLOG 3.63). The finishing path's file check
-- compares a master's own frame rate with the project's (lib/os/master-spec.ts `deliveryTargets`), and nothing in the suite said what
-- that was. Asked in pre-production, where the camera department settles it; not asked of a podcast. Option ids are the rate with
-- the decimal point written as an underscore, so a rule can name them (`chose`) and the check reads the number back.
-- Catalogue data only: no table, policy or function changes. Re-running it changes nothing.

INSERT INTO public.brief_questions (key, phase, label, hint, kind, options, unit, min_value, max_value, ask_when, position)
VALUES ('frame_rate', 'pre-production', 'Frame rate', 'What the camera shoots and the master is delivered at.', 'one', '[
  {"id":"23_976","label":"23.976","hint":"Film look for North American TV and streaming"},
  {"id":"24","label":"24","hint":"Cinema"},
  {"id":"25","label":"25","hint":"PAL countries"},
  {"id":"29_97","label":"29.97","hint":"North American TV"},
  {"id":"30","label":"30","hint":"Web video"},
  {"id":"48","label":"48"},
  {"id":"50","label":"50"},
  {"id":"59_94","label":"59.94"},
  {"id":"60","label":"60","hint":"Sport, games, high-motion web"}
]', NULL, NULL, NULL, '{"not_formats":["Podcast"]}', 16)
ON CONFLICT (key) DO NOTHING;
