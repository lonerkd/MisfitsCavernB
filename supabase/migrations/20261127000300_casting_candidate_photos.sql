-- Casting, slice 2 (4.15): photos on a candidate. A producer attaches images from the project's Library to a candidate.
-- project_id is kept equal to the candidate's and the media item's by composite foreign keys, so a photo from another
-- project cannot be attached. Read: anyone who can access the project; write: `casting.decide` (the owner holds it).

ALTER TABLE public.casting_candidates
  ADD CONSTRAINT casting_candidates_id_project_key UNIQUE (id, project_id);

CREATE TABLE public.casting_candidate_photos (
  candidate_id uuid NOT NULL,
  media_id uuid NOT NULL,
  project_id uuid NOT NULL,
  "position" integer NOT NULL DEFAULT 0,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT casting_candidate_photos_pkey PRIMARY KEY (candidate_id, media_id),
  CONSTRAINT casting_candidate_photos_candidate_fkey FOREIGN KEY (candidate_id, project_id)
    REFERENCES public.casting_candidates(id, project_id) ON DELETE CASCADE,
  CONSTRAINT casting_candidate_photos_media_fkey FOREIGN KEY (media_id, project_id)
    REFERENCES public.media(id, project_id) ON DELETE CASCADE,
  CONSTRAINT casting_candidate_photos_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id) ON DELETE SET NULL
);
CREATE INDEX casting_candidate_photos_media_idx ON public.casting_candidate_photos USING btree (media_id);
CREATE INDEX casting_candidate_photos_project_idx ON public.casting_candidate_photos USING btree (project_id);
CREATE INDEX casting_candidate_photos_created_by_idx ON public.casting_candidate_photos USING btree (created_by);

-- Only images can be a photo (checked on insert and whenever the media or project changes).
CREATE FUNCTION internal.casting_photo_must_be_image()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if not exists (select 1 from public.media m where m.id = new.media_id and m.project_id = new.project_id and m.kind = 'image') then
    raise exception 'A candidate photo must be an image from this project''s library' using errcode = '23514';
  end if;
  return new;
end;
$function$;
CREATE TRIGGER casting_candidate_photos_image BEFORE INSERT OR UPDATE OF media_id, project_id ON public.casting_candidate_photos
  FOR EACH ROW EXECUTE FUNCTION internal.casting_photo_must_be_image();

ALTER TABLE public.casting_candidate_photos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "casting_candidate_photos view" ON public.casting_candidate_photos FOR SELECT TO authenticated
  USING (internal.can_access_project(project_id));
CREATE POLICY "casting_candidate_photos add" ON public.casting_candidate_photos FOR INSERT TO authenticated
  WITH CHECK (internal.has_capability(project_id, 'casting.decide') AND (created_by IS NULL OR created_by = (select auth.uid())));
CREATE POLICY "casting_candidate_photos change" ON public.casting_candidate_photos FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'casting.decide'))
  WITH CHECK (internal.has_capability(project_id, 'casting.decide') AND (created_by IS NULL OR created_by = (select auth.uid())));
CREATE POLICY "casting_candidate_photos remove" ON public.casting_candidate_photos FOR DELETE TO authenticated
  USING (internal.has_capability(project_id, 'casting.decide'));
REVOKE ALL ON FUNCTION internal.casting_photo_must_be_image() FROM PUBLIC, anon, authenticated;

-- Every foreign key has a full leading-key index (tests/integration/index-hygiene.test.ts).
CREATE INDEX casting_candidate_photos_candidate_project_idx ON public.casting_candidate_photos USING btree (candidate_id, project_id);
CREATE INDEX casting_candidate_photos_media_project_idx ON public.casting_candidate_photos USING btree (media_id, project_id);
