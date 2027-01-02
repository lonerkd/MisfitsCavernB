-- Versions of a thing keep its links (BACKLOG 3.80 H, the last piece that needs no owner call). A version of a thing now holds, beside its
-- label and plain fields, the things it was linked to at that moment: the direction (to / from), the link kind, and the other thing's kind
-- and label, never an id. Only the body of internal.item_versions_prepare changes (from 20261219170000): no table, column or policy is added,
-- nothing is dropped. Access is unchanged: the trigger is invoker, so the links and entities the saver can read are the links a version can
-- hold, and item_versions' own read policy decides who reads the version. A guest's view (internal.guest_thing_view) allowlists its keys,
-- so a review link never shows links; versions kept before this simply have none. A version is read by everyone who can open the project,
-- so a link to a thing only some of them may see (a brand rule, a private margin note, a hidden library item) is left out, not kept.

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
  lnks jsonb;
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
    -- What the thing was linked to when the version was kept: the other thing's kind and label and the link's kind, never an id.
    -- Read as the saver (this trigger is invoker), so row security on links and entities decides what a version can hold.
    select jsonb_agg(jsonb_build_object('dir', x.dir, 'kind', x.kind, 'entity_kind', x.ekind, 'label', x.label) order by x.dir, x.kind, x.ekind, x.label)
      into lnks
    from (
      select * from (
        select 'to'::text as dir, l.kind, en.kind as ekind, en.label
        from public.links l join public.entities en on en.id = l.to_entity and en.project_id = l.project_id
        where l.from_entity = new.entity_id and l.project_id = new.project_id
          and en.kind not in ('brand_rule', 'note')
          and (en.kind <> 'media' or exists (select 1 from public.media m where m.id = en.id and m.hidden_at is null))
        union all
        select 'from'::text, l.kind, en.kind, en.label
        from public.links l join public.entities en on en.id = l.from_entity and en.project_id = l.project_id
        where l.to_entity = new.entity_id and l.project_id = new.project_id
          and en.kind not in ('brand_rule', 'note')
          and (en.kind <> 'media' or exists (select 1 from public.media m where m.id = en.id and m.hidden_at is null))
      ) u order by u.dir, u.kind, u.ekind, u.label limit 100
    ) x;
    new.snapshot_data := jsonb_strip_nulls(jsonb_build_object('type', 'thing', 'kind', e.kind, 'label', e.label, 'fields', fields, 'media', media, 'links', lnks));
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
