-- BACKLOG 3.79 / 3.90: three records named a scene or a character only as text. Each gains an id beside the text, checked to
-- be in the record's own project by a composite foreign key. The text stays as the label. No policy changes: each column is
-- covered by its table's existing policies. plans/2026-12-25-provenance.md (M1).

ALTER TABLE public.character_arcs ADD COLUMN scene_id uuid;
ALTER TABLE public.character_arcs ADD CONSTRAINT character_arcs_scene_fkey FOREIGN KEY (scene_id, project_id)
  REFERENCES public.scenes(id, project_id) ON DELETE SET NULL (scene_id);
CREATE INDEX character_arcs_scene_idx ON public.character_arcs (scene_id, project_id);

ALTER TABLE public.project_beats ADD COLUMN linked_scene_id uuid;
ALTER TABLE public.project_beats ADD CONSTRAINT project_beats_scene_fkey FOREIGN KEY (linked_scene_id, project_id)
  REFERENCES public.scenes(id, project_id) ON DELETE SET NULL (linked_scene_id);
CREATE INDEX project_beats_scene_idx ON public.project_beats (linked_scene_id, project_id);

ALTER TABLE public.jobs ADD COLUMN character_id uuid;
ALTER TABLE public.jobs ADD CONSTRAINT jobs_character_fkey FOREIGN KEY (character_id, project_id)
  REFERENCES public.characters(id, project_id) ON DELETE SET NULL (character_id);
-- jobs.project_id may be null, and a composite key with a null half is not checked: without this a job with no project could
-- point at any project's character.
ALTER TABLE public.jobs ADD CONSTRAINT jobs_character_needs_project CHECK (character_id IS NULL OR project_id IS NOT NULL);
CREATE INDEX jobs_character_idx ON public.jobs (character_id, project_id);

-- Backfill, only where exactly one row matches. Branched scripts repeat scene numbers: those stay unlinked.
WITH named AS (
  SELECT project_id, coalesce(scene_label, scene_number::text) AS name, (array_agg(id))[1] AS id
  FROM public.scenes GROUP BY 1, 2 HAVING count(*) = 1
)
UPDATE public.character_arcs a SET scene_id = n.id FROM named n
 WHERE n.project_id = a.project_id AND n.name = btrim(a.scene_ref);

WITH named AS (
  SELECT project_id, coalesce(scene_label, scene_number::text) AS name, (array_agg(id))[1] AS id
  FROM public.scenes GROUP BY 1, 2 HAVING count(*) = 1
)
UPDATE public.project_beats b SET linked_scene_id = n.id FROM named n
 WHERE n.project_id = b.project_id AND n.name = btrim(b.scene_number);

WITH named AS (
  SELECT project_id, upper(name) AS name, (array_agg(id))[1] AS id
  FROM public.characters GROUP BY 1, 2 HAVING count(*) = 1
)
UPDATE public.jobs j SET character_id = n.id FROM named n
 WHERE n.project_id = j.project_id AND n.name = upper(btrim(j.character_name));
