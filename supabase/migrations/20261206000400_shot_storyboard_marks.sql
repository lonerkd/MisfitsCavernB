-- Storyboard marks: arrows drawn over a shot's frame (a camera move, a cross, an eyeline) and short tags on the frame
-- ("push in", "OTS", "match cut"). Both belong to the shot, so they ride its existing row policy ("shots access"):
-- the project's owner and crew read and write them, an outsider sees nothing. Bounded, so a shot cannot grow without limit.
--   frame_arrows: a JSON array of up to 12 { x1, y1, x2, y2 } in a 1600 x 900 frame (the app checks the shape; the database
--                 checks that it is an array and keeps it small).
--   frame_tags:   up to 8 tags, 240 characters in all.
ALTER TABLE public.shots
  ADD COLUMN frame_arrows jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN frame_tags text[] NOT NULL DEFAULT '{}'::text[];

ALTER TABLE public.shots
  ADD CONSTRAINT shots_frame_arrows_shape CHECK (
    jsonb_typeof(frame_arrows) = 'array'
    AND jsonb_array_length(frame_arrows) <= 12
    AND octet_length(frame_arrows::text) <= 2000
  ),
  ADD CONSTRAINT shots_frame_tags_shape CHECK (
    cardinality(frame_tags) <= 8
    AND octet_length(array_to_string(frame_tags, ',')) <= 240
  );
