-- Sparks without relabelling (build pack slice 4; BACKLOG 3.87). Capture keeps an intake row for every note and link
-- it has already put in the Library (#1590) and names no source, so those rows read source 'paste', state 'kept' and
-- would show as sparks nobody promoted. From here on an insert that names no source is Capture's and reads 'capture';
-- every other writer (the spark field, the API) names its source. No stored row is changed: intake_gate records when
-- this ran, and the Sparks view leaves out 'paste' rows older than that and every 'capture' row. Whether the old rows
-- are ever relabelled is the owner's call (build pack flag O1). One row, readable by any signed-in person, written by
-- nobody.
ALTER TABLE public.intake_items ALTER COLUMN source SET DEFAULT 'capture';

CREATE TABLE public.intake_gate (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  legacy_before timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.intake_gate DEFAULT VALUES;
ALTER TABLE public.intake_gate ENABLE ROW LEVEL SECURITY;
CREATE POLICY "intake gate read" ON public.intake_gate FOR SELECT TO authenticated USING (true);
REVOKE ALL ON public.intake_gate FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.intake_gate TO authenticated;
