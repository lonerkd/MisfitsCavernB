-- A pickup day on the call sheet (owner, 2026-12-27: "a way to mark a pickup day"): a plain flag on the day's sheet, so the crew reading
-- the sheet knows the day is for shots missed or added after the main schedule. An ordinary call sheet column, so the existing
-- project-scoped RLS applies unchanged (the owner and crew who shape the project write it; the confirmed crew read it; an outsider sees
-- nothing). Additive and not null with a default: existing sheets read as not a pickup day, and nothing is dropped or rewritten.
ALTER TABLE public.call_sheets
  ADD COLUMN pickup boolean NOT NULL DEFAULT false;
