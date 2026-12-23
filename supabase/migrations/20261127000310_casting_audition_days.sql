-- Casting, slice 2 (4.15): an audition day, a kind of call sheet. One day (date, general call, address, notes, issued)
-- with a time slot per candidate. It lives beside `call_sheets` rather than in it on purpose: a shoot call sheet is keyed
-- to a shoot day and counted by the schedule, readiness and Today, and an audition is not a shoot day.
-- Read: anyone who can access the project; write: `casting.decide`. A slot's project is tied to its day's and its
-- candidate's by composite foreign keys.

CREATE TABLE public.casting_audition_days (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  day_date date NOT NULL,
  general_call time without time zone NOT NULL DEFAULT '09:00',
  slot_minutes integer NOT NULL DEFAULT 15,
  location_address text,
  notes text,
  issued_at timestamptz,
  issued_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_by uuid DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT casting_audition_days_id_project_key UNIQUE (id, project_id),
  CONSTRAINT casting_audition_days_date_key UNIQUE (project_id, day_date),
  CONSTRAINT casting_audition_days_slot_check CHECK (slot_minutes BETWEEN 5 AND 120),
  CONSTRAINT casting_audition_days_text_len CHECK (char_length(location_address) <= 500 AND char_length(notes) <= 4000)
);
CREATE INDEX casting_audition_days_issued_by_idx ON public.casting_audition_days USING btree (issued_by);
CREATE INDEX casting_audition_days_created_by_idx ON public.casting_audition_days USING btree (created_by);

CREATE TABLE public.casting_audition_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day_id uuid NOT NULL,
  project_id uuid NOT NULL,
  candidate_id uuid NOT NULL,
  slot_time time without time zone NOT NULL,
  notes text,
  created_by uuid DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT casting_audition_slots_day_fkey FOREIGN KEY (day_id, project_id)
    REFERENCES public.casting_audition_days(id, project_id) ON DELETE CASCADE,
  CONSTRAINT casting_audition_slots_candidate_fkey FOREIGN KEY (candidate_id, project_id)
    REFERENCES public.casting_candidates(id, project_id) ON DELETE CASCADE,
  CONSTRAINT casting_audition_slots_candidate_key UNIQUE (day_id, candidate_id),
  CONSTRAINT casting_audition_slots_notes_len CHECK (char_length(notes) <= 1000)
);
CREATE INDEX casting_audition_slots_candidate_idx ON public.casting_audition_slots USING btree (candidate_id);
CREATE INDEX casting_audition_slots_project_idx ON public.casting_audition_slots USING btree (project_id);
CREATE INDEX casting_audition_slots_day_idx ON public.casting_audition_slots USING btree (day_id, slot_time);
CREATE INDEX casting_audition_slots_created_by_idx ON public.casting_audition_slots USING btree (created_by);

ALTER TABLE public.casting_audition_days ENABLE ROW LEVEL SECURITY;
CREATE POLICY "casting_audition_days view" ON public.casting_audition_days FOR SELECT TO authenticated
  USING (internal.can_access_project(project_id));
CREATE POLICY "casting_audition_days add" ON public.casting_audition_days FOR INSERT TO authenticated
  WITH CHECK (internal.has_capability(project_id, 'casting.decide') AND (created_by IS NULL OR created_by = (select auth.uid()))
    AND (issued_by IS NULL OR issued_by = (select auth.uid())));
CREATE POLICY "casting_audition_days change" ON public.casting_audition_days FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'casting.decide')) WITH CHECK (internal.has_capability(project_id, 'casting.decide'));
CREATE POLICY "casting_audition_days remove" ON public.casting_audition_days FOR DELETE TO authenticated
  USING (internal.has_capability(project_id, 'casting.decide'));

ALTER TABLE public.casting_audition_slots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "casting_audition_slots view" ON public.casting_audition_slots FOR SELECT TO authenticated
  USING (internal.can_access_project(project_id));
CREATE POLICY "casting_audition_slots add" ON public.casting_audition_slots FOR INSERT TO authenticated
  WITH CHECK (internal.has_capability(project_id, 'casting.decide') AND (created_by IS NULL OR created_by = (select auth.uid())));
CREATE POLICY "casting_audition_slots change" ON public.casting_audition_slots FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'casting.decide')) WITH CHECK (internal.has_capability(project_id, 'casting.decide'));
CREATE POLICY "casting_audition_slots remove" ON public.casting_audition_slots FOR DELETE TO authenticated
  USING (internal.has_capability(project_id, 'casting.decide'));

-- Every foreign key has a full leading-key index (tests/integration/index-hygiene.test.ts).
CREATE INDEX casting_audition_slots_candidate_project_idx ON public.casting_audition_slots USING btree (candidate_id, project_id);
CREATE INDEX casting_audition_slots_day_project_idx ON public.casting_audition_slots USING btree (day_id, project_id);

-- Authorship does not move: an update cannot reassign created_by, and issued_by is always the person who issued the day
-- (set when it is issued, cleared when it is withdrawn), never a value the client chose (review of 2026-11-27).
CREATE FUNCTION internal.casting_audition_days_keep_author()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  new.created_by := old.created_by;
  if new.issued_at is distinct from old.issued_at then
    new.issued_by := case when new.issued_at is null then null else (select auth.uid()) end;
  else
    new.issued_by := old.issued_by;
  end if;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.casting_audition_days_keep_author() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER casting_audition_days_keep_author BEFORE UPDATE ON public.casting_audition_days
  FOR EACH ROW EXECUTE FUNCTION internal.casting_audition_days_keep_author();

CREATE FUNCTION internal.casting_audition_slots_keep_author()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  new.created_by := old.created_by;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.casting_audition_slots_keep_author() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER casting_audition_slots_keep_author BEFORE UPDATE ON public.casting_audition_slots
  FOR EACH ROW EXECUTE FUNCTION internal.casting_audition_slots_keep_author();
