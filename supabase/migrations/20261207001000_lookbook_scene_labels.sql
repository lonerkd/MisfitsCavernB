-- The shared lookbook's scenes carry the number a locked script holds (BACKLOG 4.9 left list). `get_shared_lookbook` returned only the
-- position (`scene_number`), so the public page, which already reads `scene_label` when it is there, showed 12 where the script says
-- 12A; and it listed OMITTED scenes. It now returns `scene_label` and leaves omitted scenes out. Otherwise exactly as in
-- 20261207000100: still SECURITY DEFINER, same token rule (a project shared by link or public), same grants.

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
    'media', coalesce((select jsonb_agg(jsonb_build_object(
        'id', m.id, 'kind', m.kind, 'title', m.title, 'board', m.board,
        'storage_path', m.storage_path, 'external_url', m.external_url,
        'mime_type', m.mime_type, 'width', m.width, 'height', m.height
      ) order by m.created_at, m.id) from m), '[]'::jsonb),
    'scenes', coalesce((select jsonb_agg(jsonb_build_object(
        'id', sc.id, 'scene_number', sc.scene_number, 'scene_label', sc.scene_label, 'heading', sc.heading, 'media_ids', to_jsonb(sc.media_ids)
      ) order by sc.script_id, sc.ordinal) from sc), '[]'::jsonb)
  ) end;
$function$;
