-- Feedback and versions on anything (BACKLOG 3.80, workstream H; plans/2026-12-19-creative-core.md).
--
-- Until now a version (item_versions) was a snapshot of a script, and a review link showed only scripts. Now a version can
-- be a snapshot of any thing the project keeps (anything with an `entities` row: a scene, a character, a place, a track, a
-- guest, a level, a document, a library item such as a cut, a note) or of a board (the canvas, stream D), and a review link
-- shows each in its own shape. Exactly one of the three subjects, by check. The review RPCs, the audiences, the comment
-- caps and the notifications are unchanged: they work on version ids.
--
--   * The snapshot stays the database's (the prepare trigger, invoker, reads what the caller may read): a thing's label and
--     its plain fields, a board's cards, frames and pins. Person cards are left out of a board's snapshot, as the share link
--     leaves them out: a review link names no one. `snapshot` keeps a plain-text form, `snapshot_data` the structure.
--   * A deliverable's work is its copy, so versioning a deliverable versions its script (as the approval gates read it).
--   * Who reads a version now also follows its subject: a version of a thing or a board is readable only by someone who can
--     read that thing or board (a brand rule, a private board), so a snapshot never shows crew what the live row hides.
--   * Approval gates still read scripts only (internal.approval_pending_for joins scripts): a thing's version does not pass
--     or block a gate.
--   * A library item on a version a live review link shows can be signed for that link (the storage "shared read" rule),
--     as a file on a shared board already can, so a client sees the cut, the image or the board they were sent.
--   * Undo of a deleted draft (20261205000200) keeps working for the new subjects.
-- Persona test: tests/integration/versions-anything.test.ts.

-- 1. The subjects.
ALTER TABLE public.item_versions ALTER COLUMN script_id DROP NOT NULL;
ALTER TABLE public.item_versions ADD COLUMN entity_id uuid;
ALTER TABLE public.item_versions ADD COLUMN board_id uuid;
ALTER TABLE public.item_versions ADD COLUMN snapshot_data jsonb;
ALTER TABLE public.item_versions ADD CONSTRAINT item_versions_entity_fkey
  FOREIGN KEY (entity_id, project_id) REFERENCES public.entities(id, project_id) ON DELETE CASCADE;
ALTER TABLE public.item_versions ADD CONSTRAINT item_versions_board_fkey
  FOREIGN KEY (board_id, project_id) REFERENCES public.mood_boards(id, project_id) ON DELETE CASCADE;
ALTER TABLE public.item_versions ADD CONSTRAINT item_versions_one_subject
  CHECK (num_nonnulls(script_id, entity_id, board_id) = 1);
ALTER TABLE public.item_versions ADD CONSTRAINT item_versions_snapshot_data_check
  CHECK (snapshot_data IS NULL OR (jsonb_typeof(snapshot_data) = 'object' AND octet_length(snapshot_data::text) <= 262144));
CREATE UNIQUE INDEX item_versions_entity_number_key ON public.item_versions USING btree (entity_id, number) WHERE entity_id IS NOT NULL;
CREATE UNIQUE INDEX item_versions_board_number_key ON public.item_versions USING btree (board_id, number) WHERE board_id IS NOT NULL;
CREATE INDEX item_versions_entity_idx ON public.item_versions USING btree (entity_id, project_id);
CREATE INDEX item_versions_board_idx ON public.item_versions USING btree (board_id, project_id);

GRANT INSERT (entity_id, board_id) ON public.item_versions TO authenticated;

-- 2. Who reads a version: anyone on the project, and only while they can read its subject (the subqueries run as the caller).
DROP POLICY "versions read" ON public.item_versions;
CREATE POLICY "versions read" ON public.item_versions FOR SELECT TO authenticated
  USING (internal.can_access_project(project_id)
    AND (entity_id IS NULL OR EXISTS (SELECT 1 FROM public.entities e WHERE e.id = item_versions.entity_id))
    AND (board_id IS NULL OR EXISTS (SELECT 1 FROM public.mood_boards b WHERE b.id = item_versions.board_id)));

-- 3. Number and snapshot are still the database's, now for each subject. The trigger is invoker, so it reads the thing,
-- the board and its cards under the caller's own access: a person snapshots only what they can see. (Everything is inline:
-- a client role cannot name a function in the internal schema at run time.)
--   * a thing: its kind and label, and its plain fields (strings, numbers, booleans, lists of them): never ids, stamps,
--     people, storage paths or positions; a project item's own fields are its depth (a track's key and tempo); a library
--     item also carries what shows it (its kind, storage path and link), unless it has been hidden;
--   * a board: its cards (no person cards), frames and pins, and the library items it shows (`media_ids`);
--   * `snapshot` is the plain-text form: the label, then one line a field or a card.
CREATE OR REPLACE FUNCTION internal.item_versions_prepare()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  s record;
  e record;
  tbl text;
  r jsonb;
  fields jsonb;
  media jsonb;
begin
  if current_setting('mc.restoring_version', true) = new.id::text then
    return new;
  end if;
  if new.entity_id is not null then
    select id, kind, label into e from public.entities where id = new.entity_id and project_id = new.project_id;
    if not found then
      raise exception 'That thing is not in this project' using errcode = '23514';
    end if;
    -- A deliverable's work is its copy: version the script, as the approval gates read it.
    if e.kind = 'deliverable' then
      new.script_id := new.entity_id;
      new.entity_id := null;
    end if;
  end if;
  if new.script_id is not null then
    select content, project_id into s from public.scripts where id = new.script_id;
    if not found or s.project_id is distinct from new.project_id then
      raise exception 'That script is not in this project' using errcode = '23514';
    end if;
    new.number := coalesce((select max(number) from public.item_versions where script_id = new.script_id), 0) + 1;
    new.snapshot := coalesce(s.content, '');
    new.snapshot_data := null;
  elsif new.entity_id is not null then
    tbl := case e.kind
      when 'scene' then 'scenes'
      when 'character' then 'characters'
      when 'location' then 'project_locations'
      when 'shoot_day' then 'shoot_days'
      when 'task' then 'project_tasks'
      when 'document' then 'project_documents'
      when 'media' then 'media'
      when 'note' then 'script_annotations'
      when 'ad_reference' then 'ad_references'
      when 'brand_rule' then 'brand_rules'
      else 'project_items'
    end;
    execute format('select to_jsonb(t) from public.%I t where t.id = $1', tbl) into r using new.entity_id;
    if r is null then
      raise exception 'That thing is not in this project' using errcode = '23514';
    end if;
    select coalesce(jsonb_object_agg(f.key, f.value order by f.layer), '{}'::jsonb) into fields
    from (
      select key, value, 1 as layer from jsonb_each(r)
      union all
      select key, value, 2 from jsonb_each(case when tbl = 'project_items' and jsonb_typeof(r->'fields') = 'object' then r->'fields' else '{}'::jsonb end)
    ) f
    where f.key !~ '(^id$|_id$|_ids$|_at$|_by$)'
      and f.key not in ('sort_order', 'ordinal', 'position', 'storage_path', 'token', 'share_token', 'hidden_reason', 'lifecycle',
                        'shared', 'size_bytes', 'width', 'height', 'mime_type', 'read_seconds', 'search', 'fts', 'tsv', 'embedding',
                        'x', 'y', 'z', 'w', 'h', 'fields', 'label', 'kind')
      and (
        (jsonb_typeof(f.value) = 'string' and btrim(f.value #>> '{}') <> '')
        or jsonb_typeof(f.value) in ('number', 'boolean')
        or (jsonb_typeof(f.value) = 'array' and jsonb_array_length(f.value) > 0
            and not exists (select 1 from jsonb_array_elements(f.value) a where jsonb_typeof(a) in ('object', 'array')))
      );
    if tbl = 'media' and (r->>'hidden_at') is null then
      media := jsonb_build_object('kind', r->>'kind', 'storage_path', r->>'storage_path', 'external_url', r->>'external_url', 'mime_type', r->>'mime_type');
    end if;
    new.snapshot_data := jsonb_strip_nulls(jsonb_build_object('type', 'thing', 'kind', e.kind, 'label', e.label, 'fields', fields, 'media', media));
    new.number := coalesce((select max(number) from public.item_versions where entity_id = new.entity_id), 0) + 1;
    new.snapshot := coalesce(e.label, '') || coalesce(E'\n' || (
      select string_agg(f.key || ': ' || case jsonb_typeof(f.value)
               when 'array' then (select string_agg(a #>> '{}', ', ') from jsonb_array_elements(f.value) a)
               else f.value #>> '{}' end, E'\n' order by f.key)
      from jsonb_each(fields) f), '');
  elsif new.board_id is not null then
    select jsonb_build_object(
      'type', 'board',
      'label', b.name,
      'template', b.template,
      'items', coalesce((
        select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
          'id', i.id, 'x', i.x, 'y', i.y, 'w', i.w, 'z', i.z, 'note', i.note, 'group_id', i.group_id,
          'media', case when m.id is null then null else jsonb_build_object(
            'id', m.id, 'kind', m.kind, 'title', m.title, 'storage_path', m.storage_path, 'external_url', m.external_url) end,
          'entity', case when en.id is null then null else jsonb_build_object('id', en.id, 'kind', en.kind, 'label', en.label) end,
          'pins', (
            select jsonb_agg(jsonb_build_object('id', pn.id, 'x', pn.x, 'y', pn.y, 'text', pn.text) order by pn.created_at, pn.id)
            from public.mood_board_pins pn where pn.item_id = i.id)
        )) order by i.z, i.created_at, i.id)
        from public.mood_board_items i
        left join public.media m on m.id = i.media_id and m.hidden_at is null
        left join public.entities en on en.id = i.entity_id
        where i.board_id = b.id and i.person_id is null
      ), '[]'::jsonb),
      'groups', coalesce((
        select jsonb_agg(jsonb_build_object('id', g.id, 'label', g.label, 'x', g.x, 'y', g.y, 'w', g.w, 'h', g.h) order by g.created_at, g.id)
        from public.mood_board_groups g where g.board_id = b.id
      ), '[]'::jsonb),
      'media_ids', coalesce((
        select jsonb_agg(distinct m.id)
        from public.mood_board_items i join public.media m on m.id = i.media_id and m.hidden_at is null
        where i.board_id = b.id and i.person_id is null
      ), '[]'::jsonb)
    ) into r
    from public.mood_boards b where b.id = new.board_id and b.project_id = new.project_id;
    if r is null then
      raise exception 'That board is not in this project' using errcode = '23514';
    end if;
    new.snapshot_data := r;
    new.number := coalesce((select max(number) from public.item_versions where board_id = new.board_id), 0) + 1;
    new.snapshot := coalesce(r->>'label', '') || coalesce(E'\n' || (
      select string_agg(coalesce(c->>'note', c#>>'{entity,label}', c#>>'{media,title}', ''), E'\n' order by n)
      from jsonb_array_elements(r->'items') with ordinality as x(c, n)), '');
  end if;
  new.status := 'draft';
  new.sent_at := null;
  new.guest_decision := null;
  new.guest_decided_at := null;
  new.guest_name := null;
  new.confirmed_at := null;
  new.confirmed_by := null;
  return new;
end;
$function$;

-- What was sent stays what was sent: now also its subject and its structured snapshot.
CREATE OR REPLACE FUNCTION internal.item_versions_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if new.snapshot is distinct from old.snapshot or new.number is distinct from old.number
     or new.script_id is distinct from old.script_id or new.project_id is distinct from old.project_id
     or new.entity_id is distinct from old.entity_id or new.board_id is distinct from old.board_id
     or new.snapshot_data is distinct from old.snapshot_data
     or new.created_by is distinct from old.created_by or new.created_at is distinct from old.created_at then
    raise exception 'A version cannot be rewritten' using errcode = '23514';
  end if;
  if new.status is distinct from old.status then
    if not (old.status = 'draft' and new.status = 'sent') then
      raise exception 'A version can only go from draft to sent' using errcode = '23514';
    end if;
    new.sent_at := now();
  end if;
  if new.confirmed_at is distinct from old.confirmed_at or new.confirmed_by is distinct from old.confirmed_by then
    if new.confirmed_at is not null and old.guest_decision is null then
      raise exception 'Nothing to confirm yet: the client has not decided' using errcode = '23514';
    end if;
    if new.confirmed_at is not null then
      new.confirmed_by := (select auth.uid());
      new.confirmed_at := now();
    else
      new.confirmed_by := null;
    end if;
  end if;
  return new;
end;
$function$;

-- 4. Undo of a deleted draft, for every subject (the subject's own foreign key takes what was kept when it goes).
ALTER TABLE internal.deleted_draft_versions ALTER COLUMN script_id DROP NOT NULL;
ALTER TABLE internal.deleted_draft_versions ADD COLUMN entity_id uuid REFERENCES public.entities(id) ON DELETE CASCADE;
ALTER TABLE internal.deleted_draft_versions ADD COLUMN board_id uuid REFERENCES public.mood_boards(id) ON DELETE CASCADE;
CREATE INDEX deleted_draft_versions_entity_idx ON internal.deleted_draft_versions (entity_id);
CREATE INDEX deleted_draft_versions_board_idx ON internal.deleted_draft_versions (board_id);

CREATE OR REPLACE FUNCTION internal.item_versions_keep_draft()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  delete from internal.deleted_draft_versions where deleted_at < now() - interval '1 day';
  -- Only a draft deleted on its own: when the project or its subject is going too, this is a cascade and nothing is kept.
  if old.status = 'draft'
     and exists (select 1 from public.projects where id = old.project_id)
     and (old.script_id is null or exists (select 1 from public.scripts where id = old.script_id))
     and (old.entity_id is null or exists (select 1 from public.entities where id = old.entity_id))
     and (old.board_id is null or exists (select 1 from public.mood_boards where id = old.board_id)) then
    insert into internal.deleted_draft_versions (id, project_id, script_id, entity_id, board_id, version, comments, deleted_by)
    values (
      old.id, old.project_id, old.script_id, old.entity_id, old.board_id, to_jsonb(old),
      coalesce((select jsonb_agg(to_jsonb(c) order by c.created_at) from public.review_comments c where c.version_id = old.id), '[]'::jsonb),
      (select auth.uid())
    )
    on conflict (id) do update set version = excluded.version, comments = excluded.comments, deleted_by = excluded.deleted_by, deleted_at = now();
  end if;
  return old;
end;
$function$;

CREATE OR REPLACE FUNCTION public.restore_draft_version(p_version uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  t internal.deleted_draft_versions;
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  delete from internal.deleted_draft_versions where deleted_at < now() - interval '1 day';
  select * into t from internal.deleted_draft_versions where id = p_version for update;
  if not found then
    raise exception 'There is no deleted draft to put back' using errcode = 'P0002';
  end if;
  if not internal.can_shape_project(t.project_id) then
    raise exception 'Only someone who shapes the project can put a draft back' using errcode = '42501';
  end if;
  -- The numbering trigger's check is skipped for the restored row, so make it here.
  if t.script_id is not null and not exists (select 1 from public.scripts where id = t.script_id and project_id = t.project_id) then
    raise exception 'That script is not in this project any more' using errcode = '23503';
  end if;
  if t.entity_id is not null and not exists (select 1 from public.entities where id = t.entity_id and project_id = t.project_id) then
    raise exception 'That thing is not in this project any more' using errcode = '23503';
  end if;
  if t.board_id is not null and not exists (select 1 from public.mood_boards where id = t.board_id and project_id = t.project_id) then
    raise exception 'That board is not in this project any more' using errcode = '23503';
  end if;
  perform set_config('mc.restoring_version', p_version::text, true);
  -- A person whose account went while the draft was kept is no longer in auth.users: the live rows would have had that reference set
  -- to null (ON DELETE SET NULL), so do the same here instead of failing on the foreign key.
  insert into public.item_versions
    select (r).* from (
      select jsonb_populate_record(null::public.item_versions,
        t.version
        || jsonb_build_object('created_by', case when exists (select 1 from auth.users u where u.id = nullif(t.version->>'created_by', '')::uuid) then t.version->'created_by' else 'null'::jsonb end)
        || jsonb_build_object('confirmed_by', case when exists (select 1 from auth.users u where u.id = nullif(t.version->>'confirmed_by', '')::uuid) then t.version->'confirmed_by' else 'null'::jsonb end)
      ) as r
    ) x;
  insert into public.review_comments
    select (c).* from (
      select jsonb_populate_record(null::public.review_comments,
        e || jsonb_build_object('author_id', case when exists (select 1 from auth.users u where u.id = nullif(e->>'author_id', '')::uuid) then e->'author_id' else 'null'::jsonb end)
      ) as c
      from jsonb_array_elements(t.comments) e
    ) y;
  perform set_config('mc.restoring_version', '', true);
  delete from internal.deleted_draft_versions where id = p_version;
  return p_version;
end;
$function$;

-- 5. The guest's view: each version says what it is a version of, and carries its structure.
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
        'snapshot', v.snapshot,
        'snapshot_data', v.snapshot_data,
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

-- 6. A file a live review link shows can be signed for it: a library item sent as a version, or one on a board sent as a version.
CREATE OR REPLACE FUNCTION internal.is_shared_media_object(object_name text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.media m join public.projects p on p.id = m.project_id
    where m.storage_path = object_name and m.shared and m.hidden_at is null and p.visibility in ('link', 'public')
  ) or exists (
    select 1 from public.media m
    join public.mood_board_items i on i.media_id = m.id and i.project_id = m.project_id
    join public.mood_board_shares sh on sh.board_id = i.board_id
    where m.storage_path = object_name and m.hidden_at is null
      and (sh.expires_at is null or sh.expires_at > now())
  ) or exists (
    select 1 from public.media m
    join public.item_versions v on v.project_id = m.project_id and v.status = 'sent'
      and (v.entity_id = m.id or (v.board_id is not null and v.snapshot_data->'media_ids' @> jsonb_build_array(m.id)))
    join public.review_links l on l.project_id = v.project_id and v.id = any (l.version_ids)
    where m.storage_path = object_name and m.hidden_at is null
      and l.revoked_at is null and (l.expires_at is null or l.expires_at > now())
  );
$function$;
