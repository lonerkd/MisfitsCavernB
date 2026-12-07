-- Casting (4.15): a candidate's self-tape has somewhere to live.
-- A tape is a video or a link (YouTube, Vimeo, a private cloud link) in the project's Library, attached to a candidate. The video itself is the Library's own media row, so it is stored in the same private
-- project-media bucket, read through the same short-lived signed links, and is archived, shared or deleted with the Library
-- (never shared by being a tape: media.shared stays the owner's decision). Same shape and rights as the candidate photos
-- (20261127000300): project_id is kept equal to the candidate's and the media item's by composite foreign keys, so a tape from
-- another project cannot be attached; read by anyone who can open the project; written by whoever holds casting.decide.
-- No SECURITY DEFINER function. Apply from this file exactly as written.

CREATE TABLE public.casting_candidate_tapes (
  candidate_id uuid NOT NULL,
  media_id uuid NOT NULL,
  project_id uuid NOT NULL,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT casting_candidate_tapes_pkey PRIMARY KEY (candidate_id, media_id),
  CONSTRAINT casting_candidate_tapes_candidate_fkey FOREIGN KEY (candidate_id, project_id)
    REFERENCES public.casting_candidates(id, project_id) ON DELETE CASCADE,
  CONSTRAINT casting_candidate_tapes_media_fkey FOREIGN KEY (media_id, project_id)
    REFERENCES public.media(id, project_id) ON DELETE CASCADE,
  CONSTRAINT casting_candidate_tapes_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id) ON DELETE SET NULL
);
CREATE INDEX casting_candidate_tapes_media_idx ON public.casting_candidate_tapes USING btree (media_id);
CREATE INDEX casting_candidate_tapes_project_idx ON public.casting_candidate_tapes USING btree (project_id);
CREATE INDEX casting_candidate_tapes_created_by_idx ON public.casting_candidate_tapes USING btree (created_by);
CREATE INDEX casting_candidate_tapes_candidate_project_idx ON public.casting_candidate_tapes USING btree (candidate_id, project_id);
CREATE INDEX casting_candidate_tapes_media_project_idx ON public.casting_candidate_tapes USING btree (media_id, project_id);

-- Only a video or a link can be a tape (checked on insert and whenever the media or project changes).
CREATE FUNCTION internal.casting_tape_must_be_video()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if not exists (select 1 from public.media m where m.id = new.media_id and m.project_id = new.project_id and m.kind in ('video', 'link')) then
    raise exception 'A candidate tape must be a video or a link from this project''s library' using errcode = '23514';
  end if;
  return new;
end;
$function$;
CREATE TRIGGER casting_candidate_tapes_video BEFORE INSERT OR UPDATE OF media_id, project_id ON public.casting_candidate_tapes
  FOR EACH ROW EXECUTE FUNCTION internal.casting_tape_must_be_video();
REVOKE ALL ON FUNCTION internal.casting_tape_must_be_video() FROM PUBLIC, anon, authenticated;

ALTER TABLE public.casting_candidate_tapes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "casting_candidate_tapes view" ON public.casting_candidate_tapes FOR SELECT TO authenticated
  USING (internal.can_access_project(project_id));
CREATE POLICY "casting_candidate_tapes add" ON public.casting_candidate_tapes FOR INSERT TO authenticated
  WITH CHECK (internal.has_capability(project_id, 'casting.decide') AND (created_by IS NULL OR created_by = (select auth.uid())));
CREATE POLICY "casting_candidate_tapes change" ON public.casting_candidate_tapes FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'casting.decide'))
  WITH CHECK (internal.has_capability(project_id, 'casting.decide') AND (created_by IS NULL OR created_by = (select auth.uid())));
CREATE POLICY "casting_candidate_tapes remove" ON public.casting_candidate_tapes FOR DELETE TO authenticated
  USING (internal.has_capability(project_id, 'casting.decide'));
