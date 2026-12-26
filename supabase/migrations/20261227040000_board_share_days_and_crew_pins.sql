-- Mood boards, two leftovers of 4.5 (additive; nothing is dropped, deleted or rewritten):
--
-- 1. A share link's expiry is worked out by the database. The browser used to send an absolute time computed from its
--    own clock while get_shared_board compares with now(), so a wrong device clock made a link live too long or too
--    short. A writer now sends a number of days in the write-only `expiry_days` and a trigger sets `expires_at` from the
--    database's clock; the column reads back null. Sending `expires_at` directly still works (clearing it, for one).
-- 2. A pin can be crew only. The shared link carried every pin of a card; a crew-only pin stays on the Studio's board
--    and is left out of get_shared_board.

-- 1. Expiry from the database's clock.
ALTER TABLE public.mood_board_shares ADD COLUMN expiry_days integer;
GRANT UPDATE (expiry_days) ON public.mood_board_shares TO authenticated;

CREATE OR REPLACE FUNCTION internal.mood_board_shares_set_expiry()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if new.expiry_days is not null then
    -- Checked here, not by a constraint: the trigger clears the column before a constraint would see it.
    if new.expiry_days not between 1 and 3650 then
      raise exception 'A link lasts 1 to 3650 days' using errcode = '22023';
    end if;
    new.expires_at := now() + make_interval(days => new.expiry_days);
    new.expiry_days := null;
  end if;
  return new;
end;
$function$;
CREATE TRIGGER mood_board_shares_set_expiry BEFORE INSERT OR UPDATE ON public.mood_board_shares
  FOR EACH ROW EXECUTE FUNCTION internal.mood_board_shares_set_expiry();

-- 2. Crew-only pins.
ALTER TABLE public.mood_board_pins ADD COLUMN crew_only boolean DEFAULT false NOT NULL;

CREATE OR REPLACE FUNCTION public.get_shared_board(p_token text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with s as (
    select b.id, b.name, b.template, p.title as project_title
    from public.mood_board_shares sh
    join public.mood_boards b on b.id = sh.board_id
    join public.projects p on p.id = b.project_id
    where sh.token = p_token and coalesce(p_token, '') <> ''
      and (sh.expires_at is null or sh.expires_at > now())
  )
  select case when exists (select 1 from s) then jsonb_build_object(
    'name', (select name from s),
    'template', (select template from s),
    'project_title', (select project_title from s),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id, 'x', i.x, 'y', i.y, 'w', i.w, 'z', i.z, 'note', i.note,
        'media', case when m.id is null or m.hidden_at is not null then null else jsonb_build_object(
          'id', m.id, 'kind', m.kind, 'title', m.title, 'storage_path', m.storage_path,
          'external_url', m.external_url, 'mime_type', m.mime_type, 'width', m.width, 'height', m.height) end,
        'entity', case when e.id is null then null else jsonb_build_object('kind', e.kind, 'label', e.label) end,
        'pins', coalesce((
          select jsonb_agg(jsonb_build_object('id', pn.id, 'x', pn.x, 'y', pn.y, 'text', pn.text) order by pn.created_at, pn.id)
          from public.mood_board_pins pn where pn.item_id = i.id and not pn.crew_only
        ), '[]'::jsonb)
      ) order by i.z, i.created_at, i.id)
      from public.mood_board_items i
      left join public.media m on m.id = i.media_id
      left join public.entities e on e.id = i.entity_id
      where i.board_id = (select id from s) and i.person_id is null
    ), '[]'::jsonb),
    'groups', coalesce((
      select jsonb_agg(jsonb_build_object('id', g.id, 'label', g.label, 'x', g.x, 'y', g.y, 'w', g.w, 'h', g.h) order by g.created_at, g.id)
      from public.mood_board_groups g where g.board_id = (select id from s)
    ), '[]'::jsonb)
  ) end;
$function$;
REVOKE ALL ON FUNCTION public.get_shared_board(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_shared_board(text) TO anon, authenticated, service_role;
