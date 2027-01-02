-- Characters (4.8), two decided slices (owner 2027-01-01: "yes" to both):
--
-- (1) Relationship kinds per direction: one nullable column on character_relationships. The row still holds one
--     relationship per pair (the unordered-pair key stays); `kind` is what the first character is to the other and
--     `kind_back` is what the other is to the first ("mentor" / "student"). Null keeps today's one-word reading.
-- (2) Voice samples: a few short recordings of how a character sounds, kept beside the character card. A private
--     `character-voices` bucket (audio only, 10 MB a file) and a table that names each file. Read: anyone who can
--     open the project. Add and remove: whoever shapes it. At most five a character, so a card stays a card.
--
-- Additive only: one column, one table, one bucket, three storage policies, one trigger. Nothing is dropped or deleted.

-- (1) kind_back -------------------------------------------------------------------------------------------------

ALTER TABLE public.character_relationships
  ADD COLUMN kind_back text CHECK (kind_back IS NULL OR char_length(btrim(kind_back)) BETWEEN 1 AND 60);

-- (2) Voice samples ---------------------------------------------------------------------------------------------

CREATE TABLE public.character_voice_samples (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  character_id uuid NOT NULL REFERENCES public.script_characters(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  -- `<project id>/<character id>/<file>` in the character-voices bucket (the path is how the bucket's policies know the project).
  storage_path text NOT NULL UNIQUE,
  label text NOT NULL CHECK (char_length(btrim(label)) BETWEEN 1 AND 80),
  mime_type text NOT NULL CHECK (mime_type LIKE 'audio/%'),
  size_bytes integer NOT NULL CHECK (size_bytes BETWEEN 1 AND 10485760),
  duration_seconds numeric(7,1) CHECK (duration_seconds IS NULL OR duration_seconds BETWEEN 0 AND 3600),
  created_by uuid DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT character_voice_samples_path_in_project CHECK (storage_path LIKE project_id::text || '/' || character_id::text || '/%')
);
CREATE INDEX character_voice_samples_character_idx ON public.character_voice_samples (character_id, created_at);
CREATE INDEX character_voice_samples_project_idx ON public.character_voice_samples (project_id);
CREATE INDEX character_voice_samples_created_by_idx ON public.character_voice_samples (created_by);

-- A sample is filed under the project its character's script belongs to, and a card holds at most five. Invoker: a writer who
-- cannot read the character is refused too.
CREATE FUNCTION internal.character_voice_samples_check() RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.script_characters c JOIN public.scripts s ON s.id = c.script_id
                  WHERE c.id = NEW.character_id AND s.project_id = NEW.project_id) THEN
    RAISE EXCEPTION 'A voice sample belongs to a character of the same project' USING ERRCODE = '23514';
  END IF;
  IF (SELECT count(*) FROM public.character_voice_samples v WHERE v.character_id = NEW.character_id) >= 5 THEN
    RAISE EXCEPTION 'A character holds at most five voice samples' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION internal.character_voice_samples_check() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER character_voice_samples_check BEFORE INSERT ON public.character_voice_samples
  FOR EACH ROW EXECUTE FUNCTION internal.character_voice_samples_check();

ALTER TABLE public.character_voice_samples ENABLE ROW LEVEL SECURITY;
CREATE POLICY "character voice samples read" ON public.character_voice_samples FOR SELECT TO authenticated
  USING (internal.can_access_project(project_id));
CREATE POLICY "character voice samples add" ON public.character_voice_samples FOR INSERT TO authenticated
  WITH CHECK (internal.can_shape_project(project_id) AND created_by = (SELECT auth.uid()));
CREATE POLICY "character voice samples remove" ON public.character_voice_samples FOR DELETE TO authenticated
  USING (internal.can_shape_project(project_id));
-- No update policy: a sample is recorded again, not edited.
-- Agents are kept out of this table (the per-table agent layer, 3.88): a person's recordings are not in an agent's scope.
CREATE POLICY "agent scope" ON public.character_voice_samples AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT internal.current_agent()) IS NULL) WITH CHECK ((SELECT internal.current_agent()) IS NULL);

REVOKE ALL ON public.character_voice_samples FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.character_voice_samples TO authenticated;
GRANT ALL ON public.character_voice_samples TO service_role;

-- The files ----------------------------------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('character-voices', 'character-voices', false, 10485760, ARRAY['audio/*']);

CREATE POLICY "character-voices: read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'character-voices' AND internal.can_access_project(internal.path_project_id(name)));
CREATE POLICY "character-voices: upload" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'character-voices' AND internal.can_shape_project(internal.path_project_id(name)));
CREATE POLICY "character-voices: delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'character-voices' AND internal.can_shape_project(internal.path_project_id(name)));
