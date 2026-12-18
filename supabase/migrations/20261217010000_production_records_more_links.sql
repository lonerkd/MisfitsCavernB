-- The role tools still held places, people, shoot days, vendors and budget lines as typed text ("Pier 9", "Dana", "Rental
-- house"), so nothing else in the suite could follow them: a permit did not know its location, a PO did not know its vendor
-- or the budget line it spends. A record can now LINK to the real rows, the way it already links scenes and characters
-- (20261108040000). The typed text stays in `data` as a label, never as the truth: a record whose link is cleared keeps it.
ALTER TABLE public.production_records
  ADD COLUMN location_id uuid,
  ADD COLUMN person_id uuid,
  ADD COLUMN shoot_day_id uuid,
  ADD COLUMN vendor_id uuid,
  ADD COLUMN budget_item_id uuid;

-- Each link is a real foreign key into the record's own project; deleting the target clears only the link.
ALTER TABLE public.production_records
  ADD CONSTRAINT production_records_location_fkey FOREIGN KEY (location_id, project_id)
    REFERENCES public.project_locations (id, project_id) ON DELETE SET NULL (location_id),
  ADD CONSTRAINT production_records_shoot_day_fkey FOREIGN KEY (shoot_day_id, project_id)
    REFERENCES public.shoot_days (id, project_id) ON DELETE SET NULL (shoot_day_id),
  ADD CONSTRAINT production_records_vendor_fkey FOREIGN KEY (vendor_id, project_id)
    REFERENCES public.vendors (id, project_id) ON DELETE SET NULL (vendor_id),
  ADD CONSTRAINT production_records_budget_item_fkey FOREIGN KEY (budget_item_id, project_id)
    REFERENCES public.budget_items (id, project_id) ON DELETE SET NULL (budget_item_id),
  -- A person is an account; a deleted account leaves the link, never the record (database-and-security.md: SET NULL to profiles).
  ADD CONSTRAINT production_records_person_fkey FOREIGN KEY (person_id)
    REFERENCES public.profiles (id) ON DELETE SET NULL;

CREATE INDEX production_records_location_idx ON public.production_records (location_id, project_id) WHERE location_id IS NOT NULL;
CREATE INDEX production_records_person_idx ON public.production_records (person_id) WHERE person_id IS NOT NULL;
CREATE INDEX production_records_shoot_day_idx ON public.production_records (shoot_day_id, project_id) WHERE shoot_day_id IS NOT NULL;
CREATE INDEX production_records_vendor_idx ON public.production_records (vendor_id, project_id) WHERE vendor_id IS NOT NULL;
CREATE INDEX production_records_budget_item_idx ON public.production_records (budget_item_id, project_id) WHERE budget_item_id IS NOT NULL;

-- A person can carry no project in a foreign key: the linked person must be on the record's project (its owner, or crew who
-- have not declined). Linking anyone else would put a stranger's name on the project's records.
CREATE FUNCTION internal.production_records_person_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if new.person_id is null then
    return new;
  end if;
  if not exists (select 1 from public.projects p where p.id = new.project_id and p.creator_id = new.person_id)
     and not exists (select 1 from public.project_crew c
                      where c.project_id = new.project_id and c.user_id = new.person_id and COALESCE(c.status, 'confirmed') <> 'declined') then
    raise exception 'A linked person must be on this project' using errcode = '23514';
  end if;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.production_records_person_guard() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER production_records_person_guard BEFORE INSERT OR UPDATE OF person_id, project_id ON public.production_records
  FOR EACH ROW EXECUTE FUNCTION internal.production_records_person_guard();

-- Someone who leaves the crew leaves the records' links (their name stays as the label). A definer trigger: the person who
-- removes a crew row (or the one leaving) may not be able to edit every record that names them, and a link to someone off the
-- project must not stay. It only clears `person_id` on that one project, for that one person.
CREATE FUNCTION internal.production_records_unlink_person()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if exists (select 1 from public.projects p where p.id = old.project_id and p.creator_id = old.user_id) then
    return old;
  end if;
  update public.production_records
     set person_id = null
   where project_id = old.project_id and person_id = old.user_id;
  return old;
end;
$function$;
REVOKE ALL ON FUNCTION internal.production_records_unlink_person() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER production_records_unlink_person AFTER DELETE ON public.project_crew
  FOR EACH ROW EXECUTE FUNCTION internal.production_records_unlink_person();

-- Backfill: match the typed text to a real row only when the match is unambiguous. Anything else stays a label.
-- Places are stored upper case and unique per project.
UPDATE public.production_records r
   SET location_id = l.id
  FROM public.project_locations l
 WHERE r.kind IN ('safety', 'rehearsals', 'permits', 'scouts')
   AND l.project_id = r.project_id
   AND l.name = upper(btrim(COALESCE(r.data ->> 'location', r.data ->> 'locationName', '')));

-- Vendors: the name, ignoring case, when one vendor of the project has it.
UPDATE public.production_records r
   SET vendor_id = v.id
  FROM public.vendors v
 WHERE r.kind IN ('vfxShots', 'purchaseOrders')
   AND v.project_id = r.project_id
   AND lower(btrim(v.name)) = lower(btrim(r.data ->> 'vendor'))
   AND (SELECT count(*) FROM public.vendors v2 WHERE v2.project_id = r.project_id AND lower(btrim(v2.name)) = lower(btrim(r.data ->> 'vendor'))) = 1;

-- A PO's department: the budget line of that category, when the project has exactly one.
UPDATE public.production_records r
   SET budget_item_id = b.id
  FROM public.budget_items b
 WHERE r.kind = 'purchaseOrders'
   AND b.project_id = r.project_id
   AND lower(btrim(b.category)) = lower(btrim(r.data ->> 'department'))
   AND (SELECT count(*) FROM public.budget_items b2 WHERE b2.project_id = r.project_id AND lower(btrim(b2.category)) = lower(btrim(r.data ->> 'department'))) = 1;

-- Shoot days: a wrap or offload dated on exactly one shoot day of the project (or a wrap's day number).
UPDATE public.production_records r
   SET shoot_day_id = d.id
  FROM public.shoot_days d
 WHERE r.kind IN ('wraps', 'mediaOffloads')
   AND d.project_id = r.project_id
   AND (r.data ->> 'date') ~ '^\d{4}-\d{2}-\d{2}$'
   AND d.shoot_date = (r.data ->> 'date')::date
   AND (SELECT count(*) FROM public.shoot_days d2 WHERE d2.project_id = r.project_id AND d2.shoot_date = (r.data ->> 'date')::date) = 1;
UPDATE public.production_records r
   SET shoot_day_id = d.id
  FROM public.shoot_days d
 WHERE r.kind = 'wraps' AND r.shoot_day_id IS NULL
   AND d.project_id = r.project_id
   AND (r.data ->> 'dayNumber') ~ '^\d{1,4}$'
   AND d.day_number = (r.data ->> 'dayNumber')::int;

-- People: the username, ignoring case, of exactly one person on the project (owner or crew who have not declined).
WITH people AS (
  SELECT p.id AS project_id, p.creator_id AS user_id FROM public.projects p
  UNION
  SELECT c.project_id, c.user_id FROM public.project_crew c WHERE COALESCE(c.status, 'confirmed') <> 'declined'
), named AS (
  SELECT r.id,
         lower(btrim(CASE r.kind
           WHEN 'scouts' THEN r.data ->> 'scout'
           WHEN 'stills' THEN r.data ->> 'photographer'
           WHEN 'makeup' THEN r.data ->> 'artist'
           WHEN 'editorial' THEN r.data ->> 'recipient'
           ELSE r.data ->> 'owner' END)) AS name,
         r.project_id
    FROM public.production_records r
   WHERE r.kind IN ('safety', 'risks', 'scouts', 'stills', 'makeup', 'editorial')
), matched AS (
  SELECT n.id, min(pe.user_id::text)::uuid AS user_id
    FROM named n
    JOIN people pe ON pe.project_id = n.project_id
    JOIN public.profiles pr ON pr.id = pe.user_id AND lower(pr.username) = n.name
   WHERE n.name <> ''
   GROUP BY n.id
  HAVING count(DISTINCT pe.user_id) = 1
)
UPDATE public.production_records r
   SET person_id = m.user_id
  FROM matched m
 WHERE r.id = m.id;
