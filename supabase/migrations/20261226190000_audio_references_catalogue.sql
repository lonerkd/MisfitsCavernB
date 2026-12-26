-- A song found without Spotify can be saved to the project (3.82): the catalogue search returns Apple or Deezer tracks, and a saved
-- one is a reference whose `uri` is the track's own page link. The check gains `catalogue`; no new column, table or policy (the
-- table's existing row security governs it, same as spotify/youtube/custom_upload).

ALTER TABLE public.project_audio_references DROP CONSTRAINT project_audio_references_reference_type_check;
ALTER TABLE public.project_audio_references ADD CONSTRAINT project_audio_references_reference_type_check
  CHECK (reference_type = ANY (ARRAY['spotify'::text, 'youtube'::text, 'custom_upload'::text, 'catalogue'::text]));
