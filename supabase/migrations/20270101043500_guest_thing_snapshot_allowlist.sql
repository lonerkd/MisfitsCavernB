-- What a guest sees of a "thing" version: only fields that describe the work (deep review #1911 P2).
--
-- internal.item_versions_prepare keeps the team's full snapshot (ids, stamps and storage paths excluded, but contact,
-- cost, notes, rates and pay stay so the team can compare versions). public.get_review used to hand that straight to
-- review-link guests. These pure helpers build the guest view:
--   * table-backed kinds (scene, character, location, shoot_day, task, document, media, note, ad_reference, brand_rule)
--     get an explicit per-kind column allowlist of descriptive fields; contact / cost / notes / coordinates / party etc.
--     are never included;
--   * open project_items kinds keep their free fields, minus keys that name sensitive things (contact, phone, email,
--     address, cost, rate, fee, pay, payment, split, pro, notes, feedback, tax, bank, lat/long...). Open kinds are
--     owner-defined, so a strict field allowlist cannot be fixed in SQL.
-- get_review filters snapshot_data and the plain snapshot text through the view at read time, so versions sent before
-- this migration are covered too. The stored item_versions rows are unchanged (team compare keeps working).
--
-- Persona test: tests/integration/versions-anything.test.ts.
CREATE OR REPLACE FUNCTION internal.guest_thing_view(p jsonb)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select jsonb_strip_nulls(jsonb_build_object(
    'type', 'thing',
    'kind', p->>'kind',
    'label', p->>'label',
    'fields', coalesce((
      select jsonb_object_agg(e.key, e.value order by e.key)
      from jsonb_each(case when jsonb_typeof(p->'fields') = 'object' then p->'fields' else '{}'::jsonb end) e(key, value)
      where case p->>'kind'
        when 'scene' then e.key in ('scene_label', 'scene_number', 'title', 'heading', 'location', 'time_of_day', 'story_time', 'story_day', 'shoot_day', 'status', 'est_duration')
        when 'character' then e.key in ('name')
        when 'location' then e.key in ('status', 'timezone')
        when 'shoot_day' then e.key in ('day_number', 'shoot_date')
        when 'task' then e.key in ('title', 'completed', 'due_date')
        when 'document' then e.key in ('title', 'kind', 'status')
        when 'media' then e.key in ('kind', 'title', 'duration_seconds', 'board')
        when 'note' then e.key in ('text', 'type', 'line_index')
        when 'ad_reference' then e.key in ('title', 'kind', 'content', 'status')
        when 'brand_rule' then e.key in ('kind', 'text', 'severity')
        else lower(e.key) <> all (array[
          'contact', 'phone', 'email', 'e-mail', 'address', 'cost', 'rate', 'fee', 'pay', 'payment', 'paid', 'price',
          'budget', 'salary', 'split', 'pro', 'ipi', 'notes', 'note', 'feedback', 'tax', 'vat', 'bank', 'iban',
          'latitude', 'longitude', 'lat', 'lng'])
      end
    ), '{}'::jsonb),
    'media', case when jsonb_typeof(p->'media') = 'object' then p->'media' else null end
  ))
$function$;
REVOKE ALL ON FUNCTION internal.guest_thing_view(jsonb) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION internal.guest_thing_text(v jsonb)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select coalesce(v->>'label', '') || coalesce(E'\n' || (
    select string_agg(e.key || ': ' || case jsonb_typeof(e.value)
             when 'array' then (select string_agg(a #>> '{}', ', ') from jsonb_array_elements(e.value) a)
             else e.value #>> '{}' end, E'\n' order by e.key)
    from jsonb_each(case when jsonb_typeof(v->'fields') = 'object' then v->'fields' else '{}'::jsonb end) e(key, value)
  ), '')
$function$;
REVOKE ALL ON FUNCTION internal.guest_thing_text(jsonb) FROM PUBLIC, anon, authenticated;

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
        'snapshot_data', case when v.snapshot_data->>'type' = 'thing' then internal.guest_thing_view(v.snapshot_data) else v.snapshot_data end,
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
