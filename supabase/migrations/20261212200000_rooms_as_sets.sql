-- Rooms of one place are one location, the rooms its sets (owner, 2026-12-12).
--
-- A heading's location keeps the room after the place: "HOUSE - KITCHEN".
-- Until now each such text became a location of its own, so one house with
-- five rooms was five places to scout, permit and pay for, and a script of
-- forty scenes could list well over a hundred. Now a scene links to its
-- place, the part before the first " - " ("HOUSE"); the rest ("KITCHEN") is
-- the set, read from the scene's own text by the app.
--
-- One exception keeps what people have already done: a location record named
-- for the whole text still wins, so a room someone kept as its own place (it
-- has an address, a contact, a cost, a permit, a status, a document or a
-- link) stays its own place, and its scenes stay with it.
--
-- The backfill moves scenes off room records nobody has touched (nothing
-- filled in, no document, no link), onto their place's record (made if
-- missing), and removes those empty room records. Scene text is unchanged.

CREATE OR REPLACE FUNCTION internal.scenes_link_place_and_day()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_name text := upper(btrim(coalesce(new.location, '')));
  v_place text;
begin
  if tg_op = 'INSERT' or new.location is distinct from old.location then
    if v_name = '' or char_length(v_name) > 200 then
      new.location_id := null;
    else
      -- A record named for the whole text (a room kept as its own place) wins.
      select id into new.location_id from public.project_locations where project_id = new.project_id and name = v_name;
      if new.location_id is null then
        v_place := btrim(split_part(v_name, ' - ', 1));
        if v_place = '' then v_place := v_name; end if;
        select id into new.location_id from public.project_locations where project_id = new.project_id and name = v_place;
        if new.location_id is null then
          insert into public.project_locations (project_id, name) values (new.project_id, v_place)
          on conflict (project_id, name) do nothing;
          select id into new.location_id from public.project_locations where project_id = new.project_id and name = v_place;
        end if;
      end if;
    end if;
  end if;
  if tg_op = 'INSERT' or new.shoot_day is distinct from old.shoot_day then
    if new.shoot_day is null or new.shoot_day < 1 then
      new.shoot_day_id := null;
    else
      select id into new.shoot_day_id from public.shoot_days where project_id = new.project_id and day_number = new.shoot_day;
      if new.shoot_day_id is null then
        insert into public.shoot_days (project_id, day_number) values (new.project_id, new.shoot_day)
        on conflict (project_id, day_number) do nothing;
        select id into new.shoot_day_id from public.shoot_days where project_id = new.project_id and day_number = new.shoot_day;
      end if;
    end if;
  end if;
  return new;
end;
$function$;

-- A new record takes the scenes whose text is its whole name, even ones
-- linked to their place until now (a room someone adds later as its own
-- place: "HOUSE - KITCHEN" moves off HOUSE), and picks up the unlinked
-- scenes in its rooms.
CREATE OR REPLACE FUNCTION internal.project_locations_link_scenes()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  update public.scenes set location_id = new.id
  where project_id = new.project_id
    and location_id is distinct from new.id
    and (upper(btrim(coalesce(location, ''))) = new.name
      or (location_id is null
        and btrim(split_part(upper(btrim(coalesce(location, ''))), ' - ', 1)) = new.name));
  return null;
end;
$function$;

-- The backfill. A room record is one whose name has a place before " - ";
-- it is untouched when it was never edited (not renamed, nothing filled in)
-- and nothing points at it but scenes. Its scenes move to the place's record
-- (made if missing), then the empty room record goes. Moving a scene is not
-- an edit of it, so its updated_at is left alone (an edit queued offline
-- before this ran still lands).
alter table public.scenes disable trigger scenes_updated_at;

do $backfill$
declare
  r record;
  v_place_id uuid;
begin
  for r in
    select l.id, l.project_id, btrim(split_part(l.name, ' - ', 1)) as place
    from public.project_locations l
    where position(' - ' in l.name) > 0
      and btrim(split_part(l.name, ' - ', 1)) <> ''
      and l.address is null and l.contact is null and l.notes is null and l.cost is null
      and l.status = 'scouting' and l.permit = 'unknown'
      and l.latitude is null and l.timezone is null
      and l.updated_at = l.created_at
      and not exists (select 1 from public.project_documents d where d.location_id = l.id)
      and not exists (select 1 from public.links k where k.from_entity = l.id or k.to_entity = l.id)
      and exists (select 1 from public.scenes s where s.location_id = l.id)
  loop
    insert into public.project_locations (project_id, name) values (r.project_id, r.place)
    on conflict (project_id, name) do nothing;
    select id into v_place_id from public.project_locations where project_id = r.project_id and name = r.place;
    update public.scenes set location_id = v_place_id where location_id = r.id;
    delete from public.project_locations where id = r.id;
  end loop;
end;
$backfill$;

alter table public.scenes enable trigger scenes_updated_at;
