-- The finishing path (BACKLOG 3.52, owner 2026-11-22: "sound and colour passes = post stages first, then deliverables, inside whatever
-- checklist system best takes any project type from concept to final deterministically"). The post pipeline and the deliverables were
-- free text with a status anyone could set to Done. Now a post item can be a STEP of the path: a known key (picture lock, sound mix,
-- colour grade, master, the picture master, the stems ...) that is done only when the suite's own records say so: a locked cut, no open
-- notes in its department, every spotting item approved, every cue cleared, every VFX shot approved, the steps it follows done, and,
-- for anything that produces a file, the file itself (a library item or an https link). The database refuses Done otherwise, stamps
-- who ticked it and when, and project_progress counts a step as done only while its proof still holds. Items without a key (anything
-- typed by hand, and every item made before this) work exactly as before.
--
-- Which steps a project gets, in what order, and what each is called per format is the app's (lib/os/finish.ts); what each step needs
-- is here, in one place, and a unit test keeps the two lists the same.

ALTER TABLE public.post_items
  ADD COLUMN step_key text,
  ADD COLUMN asset_media_id uuid,
  ADD COLUMN asset_url text,
  ADD COLUMN done_at timestamp with time zone,
  ADD COLUMN done_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD CONSTRAINT post_items_step_key_check CHECK (
    step_key IS NULL
    OR (kind = 'stage' AND step_key IN ('picture-lock', 'vfx', 'sound-mix', 'music', 'colour-grade', 'titles', 'master'))
    OR (kind = 'deliverable' AND step_key IN ('picture-master', 'audio-stems', 'subtitles', 'captions', 'cue-sheet', 'trailer', 'key-art',
        'stills', 'press-kit', 'screener', 'social-cut', 'cutdowns', 'thumbnail', 'episode-file', 'transcript', 'show-notes', 'cover-art'))),
  ADD CONSTRAINT post_items_asset_url_check CHECK (asset_url IS NULL OR (asset_url ~* '^https://\S+$' AND char_length(asset_url) <= 2000)),
  ADD CONSTRAINT post_items_asset_media_fkey FOREIGN KEY (asset_media_id, project_id)
    REFERENCES public.media(id, project_id) ON DELETE SET NULL (asset_media_id);

CREATE UNIQUE INDEX post_items_step_key_idx ON public.post_items USING btree (project_id, step_key) WHERE step_key IS NOT NULL;
CREATE INDEX post_items_asset_media_idx ON public.post_items USING btree (asset_media_id);
-- The composite foreign key (asset_media_id, project_id) needs its own full leading-key index (tests/integration/index-hygiene.test.ts).
CREATE INDEX post_items_asset_media_project_idx ON public.post_items USING btree (asset_media_id, project_id);
CREATE INDEX post_items_done_by_idx ON public.post_items USING btree (done_by);

-- What still stands between a step and Done, as short codes the app turns into sentences and links:
--   after:<key>          a step it follows is on this project and not done yet
--   cut-locked           no cut is locked (the picture is not locked)
--   notes:<dept>:<n>     n notes in its department are still open on the cuts
--   spots:<n>            n sound spotting items are not approved
--   cues:<n>             n music cues are not cleared (or original)
--   vfx:<n> / vfx-none   n VFX shots are not approved / none are logged (remove the step if the film has none)
--   asset                the file it produces is not attached
-- Read as the caller (RLS), so it says nothing about a project the caller cannot open.
CREATE FUNCTION public.post_step_blockers(p_project uuid, p_key text, p_kind text, p_has_asset boolean)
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
      from rule, unnest(rule.after) with ordinality as a(k, n)
     where exists (select 1 from public.post_items pi where pi.project_id = p_project and pi.step_key = a.k and pi.status <> 'done')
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
  ) x;
$function$;
REVOKE ALL ON FUNCTION public.post_step_blockers(uuid, text, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.post_step_blockers(uuid, text, text, boolean) TO authenticated, service_role;

-- A step keeps its key and kind; Done is stamped here (who and when, never what the client sends) and refused while anything above
-- stands. Removing the file of a step that is done is refused the same way: reopen it first.
CREATE FUNCTION internal.post_items_path_guard()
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
       or (new.asset_media_id is null and new.asset_url is null and (old.asset_media_id is not null or old.asset_url is not null))) then
    v_blockers := public.post_step_blockers(new.project_id, new.step_key, new.kind, new.asset_media_id is not null or new.asset_url is not null);
    if cardinality(v_blockers) > 0 then
      raise exception 'This step is not finished yet' using errcode = '23514', detail = array_to_string(v_blockers, ' ');
    end if;
  end if;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.post_items_path_guard() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER post_items_path_guard BEFORE INSERT OR UPDATE ON public.post_items FOR EACH ROW EXECUTE FUNCTION internal.post_items_path_guard();

-- project_progress: a step of the path counts as done only while its proof holds (items without a key count as before), and `finish`
-- lists every step with its status and what still stands, for the checklist. Same function, same privileges, still SECURITY INVOKER.
CREATE OR REPLACE FUNCTION public.project_progress(p_project uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SECURITY INVOKER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'status', p.status,
    'project_type', p.project_type,
    'format', (select jsonb_build_object(
                 'phase_labels', f.phase_labels,
                 'skip_phases', to_jsonb(f.skip_phases),
                 'skip_milestones', to_jsonb(f.skip_milestones),
                 'phased', f.phased)
               from public.project_formats f where f.name = p.project_type),
    'visibility', p.visibility,
    'unlock_all', coalesce(p.settings->'unlockAllTools' = 'true'::jsonb, false),
    'logline', char_length(btrim(coalesce(p.description, ''))) >= 10,
    'scripts', (select count(*) from public.scripts s
                 where s.project_id = p.id and char_length(btrim(coalesce(s.content, ''))) > 0),
    'characters', (select count(*) from public.script_characters c
                    join public.scripts s on s.id = c.script_id where s.project_id = p.id),
    'scenes', (select count(*) from public.scenes sc where sc.project_id = p.id and sc.removed_at is null),
    'scenes_wrapped', (select count(*) from public.scenes sc
                        where sc.project_id = p.id and sc.removed_at is null and sc.status = 'wrapped'),
    'beats', (select count(*) from public.project_beats b where b.project_id = p.id),
    'media', (select count(*) from public.media m where m.project_id = p.id),
    'media_shared', (select count(*) from public.media m where m.project_id = p.id and m.shared),
    'crew', (select count(*) from public.project_crew pc where pc.project_id = p.id),
    'crew_confirmed', (select count(*) from public.project_crew pc where pc.project_id = p.id and coalesce(pc.status, 'confirmed') = 'confirmed'),
    'castings', (select count(*) from public.character_castings cc where cc.project_id = p.id),
    'cast_roles', (select count(distinct sc2.character_id) from public.scene_characters sc2 where sc2.project_id = p.id),
    'cast_roles_cast', (select count(distinct sc2.character_id) from public.scene_characters sc2
                         where sc2.project_id = p.id
                           and exists (select 1 from public.character_castings cc2 where cc2.project_id = p.id and cc2.character_id = sc2.character_id)),
    'shots', (select count(*) from public.shots sh where sh.project_id = p.id),
    'call_sheets', (select count(*) from public.call_sheets cs where cs.project_id = p.id and cs.shoot_date is not null),
    'call_sheets_issued', (select count(*) from public.call_sheets cs where cs.project_id = p.id and cs.issued_at is not null),
    'shoot_start', (select min(cs.shoot_date)::text from public.call_sheets cs where cs.project_id = p.id),
    'shoot_end', (select max(cs.shoot_date)::text from public.call_sheets cs where cs.project_id = p.id),
    'locations', (select count(*) from public.project_locations l where l.project_id = p.id),
    'locations_confirmed', (select count(*) from public.project_locations l where l.project_id = p.id and l.status = 'confirmed'),
    'budget_approved', (p.budget_approved_at is not null),
    'cuts_locked', (select count(*) from public.post_cuts pc2 where pc2.project_id = p.id and pc2.locked_at is not null),
    'permits_open', (select count(*) from public.project_locations l where l.project_id = p.id and l.permit in ('needed', 'applied')),
    'breakdown_elements', (select count(*) from public.breakdown_elements be where be.project_id = p.id),
    'revisions', (select count(*) from public.script_revisions r
                   join public.scripts s on s.id = r.script_id where s.project_id = p.id),
    'tasks', (select count(*) from public.project_tasks t where t.project_id = p.id),
    'tasks_done', (select count(*) from public.project_tasks t where t.project_id = p.id and t.completed),
    'budget_lines', (select count(*) from public.budget_items bi where bi.project_id = p.id),
    'milestones', (select count(*) from public.timeline_items ti where ti.project_id = p.id),
    'cuts', (select count(*) from public.post_cuts pc where pc.project_id = p.id),
    'post_notes', (select count(*) from public.post_notes pn where pn.project_id = p.id),
    'post_notes_open', (select count(*) from public.post_notes pn where pn.project_id = p.id and pn.resolved_at is null),
    'stages', (select count(*) from public.post_items pi where pi.project_id = p.id and pi.kind = 'stage'),
    'stages_done', (select count(*) from public.post_items pi where pi.project_id = p.id and pi.kind = 'stage' and pi.status = 'done'
                      and (pi.step_key is null or cardinality(public.post_step_blockers(p.id, pi.step_key, pi.kind, pi.asset_media_id is not null or pi.asset_url is not null)) = 0)),
    'deliverables', (select count(*) from public.post_items pi where pi.project_id = p.id and pi.kind = 'deliverable'),
    'deliverables_done', (select count(*) from public.post_items pi where pi.project_id = p.id and pi.kind = 'deliverable' and pi.status = 'done'
                      and (pi.step_key is null or cardinality(public.post_step_blockers(p.id, pi.step_key, pi.kind, pi.asset_media_id is not null or pi.asset_url is not null)) = 0)),
    'finish', (select coalesce(jsonb_agg(jsonb_build_object(
                  'id', pi.id, 'key', pi.step_key, 'kind', pi.kind, 'status', pi.status, 'assigned_to', pi.assigned_to,
                  'blockers', to_jsonb(public.post_step_blockers(p.id, pi.step_key, pi.kind, pi.asset_media_id is not null or pi.asset_url is not null)))
                  order by pi.kind desc, pi.position, pi.created_at), '[]'::jsonb)
               from public.post_items pi where pi.project_id = p.id and pi.step_key is not null),
    'campaigns', (select count(*) from public.campaigns ca where ca.project_id = p.id),
    'festivals_submitted', (select count(*) from jsonb_array_elements(
                              case when jsonb_typeof(p.festival_submissions) = 'array' then p.festival_submissions else '[]'::jsonb end) f
                            where f->>'status' in ('submitted', 'accepted')),
    'portfolio', (select count(*) from public.portfolio_projects pp where pp.source_project_id = p.id)
  )
  from public.projects p
  where p.id = p_project;
$function$;
