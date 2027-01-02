-- Deep review #1911 P3 leftovers, two guards:
--
-- 1. get_shared_lookbook's scenes CTE did not check that the scene belongs to the shared project p (it joined via
--    scene_media/media, whose project match was checked, but a scene from another project linked to shared media
--    could still be listed). Join p on the scene's project so only that project's scenes are returned. The media
--    projection below is 20260101131000's approved-version wrap, kept byte-for-byte apart from the join.
--
-- 2. internal.post_items_path_guard re-validates the picture-master file when the asset changes. Its condition read
--    old.asset_media_id even on INSERT (through the tg_op = 'INSERT' arm of an OR), which only worked because the
--    OR short-circuited; make the UPDATE-only comparison explicit and null-safe (a missing old row compares false,
--    never errors). Body otherwise unchanged from 20261228000300.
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
    join p on p.id = s.project_id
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
REVOKE ALL ON FUNCTION public.get_shared_lookbook(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_shared_lookbook(text) TO anon, authenticated, postgres, service_role;

CREATE OR REPLACE FUNCTION internal.post_items_path_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_blockers text[];
begin
  if tg_op = 'UPDATE' and old.step_key is not null
     and (new.step_key is distinct from old.step_key or new.kind is distinct from old.kind) then
    raise exception 'A step of the finishing path keeps its place' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and old.step_key is null and new.step_key is not null then
    raise exception 'A step of the finishing path is added as one, not made from another item' using errcode = '42501';
  end if;
  if new.status = 'done' then
    if tg_op = 'UPDATE' and old.status = 'done' then
      new.done_at := old.done_at;
      new.done_by := old.done_by;
    else
      new.done_at := now();
      new.done_by := (select auth.uid());
    end if;
  else
    new.done_at := null;
    new.done_by := null;
  end if;
  -- A foreign-key action (a deleted library file clearing the asset) or maintenance (no JWT) is not someone ticking a step.
  if new.step_key is null or pg_trigger_depth() > 1 or (select auth.uid()) is null then
    return new;
  end if;
  if new.status = 'done' and (tg_op = 'INSERT' or old.status <> 'done'
       or (new.asset_media_id is null and new.asset_url is null and (old.asset_media_id is not null or old.asset_url is not null))
       or (tg_op = 'UPDATE' and new.step_key = 'picture-master' and new.asset_media_id is distinct from old.asset_media_id)) then
    v_blockers := public.post_step_blockers(new.project_id, new.step_key, new.kind, new.asset_media_id is not null or new.asset_url is not null);
    -- The picture master is a video: the library file being attached now (not yet stored) is checked here; post_step_blockers checks the stored one.
    if new.step_key = 'picture-master' and new.asset_media_id is not null
       and exists (select 1 from public.media m where m.id = new.asset_media_id and m.kind in ('image', 'audio', 'document'))
       and not ('asset-kind' = any (v_blockers)) then
      v_blockers := array_append(v_blockers, 'asset-kind'::text);
    end if;
    if cardinality(v_blockers) > 0 then
      raise exception 'This step is not finished yet' using errcode = '23514', detail = array_to_string(v_blockers, ' ');
    end if;
  end if;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.post_items_path_guard() FROM PUBLIC, anon, authenticated;
