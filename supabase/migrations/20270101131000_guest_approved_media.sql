-- Guests see a media item's approved version (BACKLOG 3.91; owner, 2026-12-27: "yes on all them", recommendation: a guest on a shared
-- link or a review page sees the approved version, not the original). Additive: no table changes, nothing dropped, no new
-- SECURITY DEFINER function. An item with an approved version that carries a link shows that link to guests in place of its
-- own file (its stored file path is left out, so the original is not signed for them); an item with no approved version, or an
-- approved version with no link, reads exactly as before. The team's own views and version compare are unchanged.
--
--   * internal.approved_media_view(media object, media id): the media object a guest is shown.
--   * internal.guest_media_thing / guest_media_board: apply it to a sent media thing and to a sent board's cards.
--   * public.get_review and public.get_shared_board use them (bodies otherwise as in 20270101043500 and 20261227040000).
--   * public.get_shared_lookbook (body as in 20261207001000) does the same for the link-share lookbook.
--
-- Persona test: tests/integration/media-versions.test.ts.

CREATE OR REPLACE FUNCTION internal.approved_media_view(m jsonb, p_media uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select coalesce((
    select (m - 'storage_path') || jsonb_build_object('external_url', v.external_url)
    from public.media_versions v
    where v.media_id = p_media and v.approved_at is not null and v.external_url is not null
  ), m)
$function$;
REVOKE ALL ON FUNCTION internal.approved_media_view(jsonb, uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION internal.guest_media_thing(p jsonb, p_entity uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select case when p->>'kind' = 'media' and jsonb_typeof(p->'media') = 'object' and p_entity is not null
    then jsonb_set(p, '{media}', internal.approved_media_view(p->'media', p_entity))
    else p end
$function$;
REVOKE ALL ON FUNCTION internal.guest_media_thing(jsonb, uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION internal.guest_media_board(p jsonb)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select case when jsonb_typeof(p->'items') = 'array' then jsonb_set(p, '{items}', coalesce((
    select jsonb_agg(case
        when jsonb_typeof(it->'media') = 'object' and (it->'media'->>'id') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then jsonb_set(it, '{media}', internal.approved_media_view(it->'media', (it->'media'->>'id')::uuid))
        else it end order by ord)
    from jsonb_array_elements(p->'items') with ordinality as x(it, ord)
  ), '[]'::jsonb)) else p end
$function$;
REVOKE ALL ON FUNCTION internal.guest_media_board(jsonb) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_review(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  l public.review_links;
begin
  l := internal.live_review_link(p_token);
  if l.id is null then return null; end if;
  return jsonb_build_object(
    'layer', l.layer,
    'label', l.label,
    'versions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', v.id,
        'number', v.number,
        'label', v.label,
        'subject', case when v.script_id is not null then 'script' when v.board_id is not null then 'board' else 'thing' end,
        'subject_id', coalesce(v.script_id, v.entity_id, v.board_id),
        'script_title', coalesce(s.title, v.snapshot_data->>'label', 'Untitled'),
        'script_format', s.format,
        'snapshot', case when v.snapshot_data->>'type' = 'thing' then internal.guest_thing_text(internal.guest_thing_view(v.snapshot_data)) else v.snapshot end,
        'snapshot_data', case
          when v.snapshot_data->>'type' = 'thing' then internal.guest_media_thing(internal.guest_thing_view(v.snapshot_data), v.entity_id)
          when v.snapshot_data->>'type' = 'board' then internal.guest_media_board(v.snapshot_data)
          else v.snapshot_data end,
        'sent_at', v.sent_at,
        'decision', v.guest_decision,
        'decided_at', v.guest_decided_at,
        'decided_by', v.guest_name,
        'comments', coalesce((
          select jsonb_agg(jsonb_build_object(
            'name', coalesce(c.guest_name, (select p.username from public.profiles p where p.id = c.author_id), 'The team'),
            'from_team', c.author_id is not null,
            'body', c.body,
            'at', c.created_at) order by c.created_at)
          from public.review_comments c where c.version_id = v.id), '[]'::jsonb)
      ) order by coalesce(v.script_id, v.entity_id, v.board_id), v.number)
      from public.item_versions v left join public.scripts s on s.id = v.script_id
      where v.id = any (l.version_ids) and v.status = 'sent'), '[]'::jsonb));
end;
$function$;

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
        'media', case when m.id is null or m.hidden_at is not null then null else internal.approved_media_view(jsonb_build_object(
          'id', m.id, 'kind', m.kind, 'title', m.title, 'storage_path', m.storage_path,
          'external_url', m.external_url, 'mime_type', m.mime_type, 'width', m.width, 'height', m.height), m.id) end,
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

CREATE OR REPLACE FUNCTION public.get_shared_lookbook(p_token text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with p as (
    select id from public.projects
    where share_token = p_token and coalesce(p_token, '') <> '' and visibility in ('link', 'public')
  ),
  m as (
    select md.* from public.media md join p on p.id = md.project_id where md.shared and md.hidden_at is null
  ),
  sc as (
    select s.id, s.scene_number, s.scene_label, coalesce(s.heading, s.title) as heading, s.script_id, s.ordinal,
           array_agg(sm.media_id order by sm.position, sm.created_at) as media_ids
    from public.scenes s
    join public.scene_media sm on sm.scene_id = s.id
    join m on m.id = sm.media_id
    where s.removed_at is null and not s.omitted
    group by s.id
  )
  select case when exists (select 1 from p) then jsonb_build_object(
    'media', coalesce((select jsonb_agg(internal.approved_media_view(jsonb_build_object(
        'id', m.id, 'kind', m.kind, 'title', m.title, 'board', m.board,
        'storage_path', m.storage_path, 'external_url', m.external_url,
        'mime_type', m.mime_type, 'width', m.width, 'height', m.height
      ), m.id) order by m.created_at, m.id) from m), '[]'::jsonb),
    'scenes', coalesce((select jsonb_agg(jsonb_build_object(
        'id', sc.id, 'scene_number', sc.scene_number, 'scene_label', sc.scene_label, 'heading', sc.heading, 'media_ids', to_jsonb(sc.media_ids)
      ) order by sc.script_id, sc.ordinal) from sc), '[]'::jsonb)
  ) end;
$function$;
