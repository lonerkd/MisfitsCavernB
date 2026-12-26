-- The picture master must be a video file (BACKLOG 3.52, left on the finishing path).
-- A library item of kind image, audio or document attached to the picture master now blocks Done with `asset-kind`; a video, a link
-- (its type cannot be told) and a step with no library file are as before. `post_step_blockers` is otherwise exactly as
-- 20261225100000 defined it: same signature, SECURITY INVOKER, same grants; additive (CREATE OR REPLACE, nothing dropped).
-- `internal.post_items_path_guard` (the trigger) checks the library file being attached, since the stored row is not yet the new one;
-- it is otherwise as it was, and also re-checks when a done picture master swaps its file.
-- Apply from this file exactly as written.

CREATE OR REPLACE FUNCTION public.post_step_blockers(p_project uuid, p_key text, p_kind text, p_has_asset boolean)
 RETURNS text[]
 LANGUAGE sql
 STABLE
 SECURITY INVOKER
 SET search_path TO ''
AS $function$
  with rule as (
    select coalesce((select r.after from (values
      ('picture-lock', '{}'::text[]),
      ('vfx', '{picture-lock}'::text[]),
      ('sound-mix', '{picture-lock}'::text[]),
      ('music', '{picture-lock}'::text[]),
      ('colour-grade', '{picture-lock,vfx}'::text[]),
      ('titles', '{picture-lock}'::text[]),
      ('master', '{sound-mix,music,colour-grade,titles,vfx}'::text[]),
      ('picture-master', '{master}'::text[]),
      ('audio-stems', '{sound-mix}'::text[]),
      ('subtitles', '{picture-lock}'::text[]),
      ('captions', '{picture-lock}'::text[]),
      ('cue-sheet', '{music}'::text[]),
      ('trailer', '{picture-lock}'::text[]),
      ('key-art', '{}'::text[]),
      ('stills', '{}'::text[]),
      ('press-kit', '{}'::text[]),
      ('screener', '{master}'::text[]),
      ('social-cut', '{master}'::text[]),
      ('cutdowns', '{master}'::text[]),
      ('thumbnail', '{}'::text[]),
      ('episode-file', '{master}'::text[]),
      ('transcript', '{picture-lock}'::text[]),
      ('show-notes', '{}'::text[]),
      ('cover-art', '{}'::text[])
    ) r(key, after) where r.key = p_key), '{}'::text[]) as after,
    case p_key when 'picture-lock' then 'edit' when 'sound-mix' then 'sound' when 'music' then 'music'
               when 'colour-grade' then 'color' when 'titles' then 'titles' when 'vfx' then 'vfx' end as dept
  )
  select coalesce(array_agg(x.code order by x.ord, x.sub), '{}'::text[])
  from (
    select 1 as ord, a.n as sub, 'after:' || a.k as code
      from rule, unnest(rule.after) with ordinality as a(k, n),
           lateral (select pi.status, pi.step_key, pi.kind, (pi.asset_media_id is not null or pi.asset_url is not null) as has_asset
                      from public.post_items pi where pi.project_id = p_project and pi.step_key = a.k offset 0) f
     -- `offset 0` keeps the step's own row out of the planner's reach: the recursive call below must run only for the step this
     -- one follows, never for every row of the project (that would recurse on the step itself).
     where f.status <> 'done'
        or cardinality(public.post_step_blockers(p_project, f.step_key, f.kind, f.has_asset)) > 0
    union all
    select 2, 0, 'cut-locked'
     where p_key in ('picture-lock', 'sound-mix', 'colour-grade', 'titles', 'master')
       and not exists (select 1 from public.post_cuts c where c.project_id = p_project and c.locked_at is not null)
    union all
    select 3, 0, 'notes:' || rule.dept || ':' || o.n
      from rule, lateral (select count(*) as n from public.post_notes pn
                           where pn.project_id = p_project and pn.department = rule.dept and pn.resolved_at is null) o
     where rule.dept is not null and o.n > 0
    union all
    select 4, 0, 'spots:' || o.n
      from (select count(*) as n from public.production_records pr
             where pr.project_id = p_project and pr.kind = 'spotting' and coalesce(pr.data->>'status', '') <> 'approved') o
     where p_key = 'sound-mix' and o.n > 0
    union all
    select 5, 0, 'cues:' || o.n
      from (select count(*) as n from public.production_records pr
             where pr.project_id = p_project and pr.kind = 'cues' and coalesce(pr.data->>'status', '') not in ('cleared', 'original')) o
     where p_key in ('music', 'cue-sheet') and o.n > 0
    union all
    select 6, 0, case when o.total = 0 then 'vfx-none' else 'vfx:' || o.open end
      from (select count(*) as total, count(*) filter (where coalesce(pr.data->>'status', '') <> 'approved') as open
              from public.production_records pr where pr.project_id = p_project and pr.kind = 'vfxShots') o
     where p_key = 'vfx' and (o.total = 0 or o.open > 0)
    union all
    select 7, 0, 'asset'
     where not coalesce(p_has_asset, false) and (p_kind = 'deliverable' or p_key in ('sound-mix', 'colour-grade', 'master'))
    union all
    select 8, 0, 'asset-kind'
     where p_key = 'picture-master'
       and exists (select 1 from public.post_items pi join public.media m on m.id = pi.asset_media_id
                    where pi.project_id = p_project and pi.step_key = p_key and m.kind in ('image', 'audio', 'document'))
  ) x;
$function$;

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
       or (new.step_key = 'picture-master' and new.asset_media_id is distinct from old.asset_media_id)) then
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
