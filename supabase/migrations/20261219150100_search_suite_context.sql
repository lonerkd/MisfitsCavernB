-- Search that knows where you are (BACKLOG 3.80, the creative core, workstream E).
--
-- search_suite gains two optional arguments: p_project, the project open now,
-- whose results lead (+3), and p_board, the Library board in view, whose items
-- lead within the Library (+1, inside the Library's own ranking, so they are
-- among its six). It also searches the project's own things (project_items:
-- any kind a pack or its owner names), by label, kind and the values of their
-- fields (not the field names). Everything else is as before: the caller's rights (SECURITY INVOKER,
-- so each table's policy decides), project work only from projects the caller
-- owns or is confirmed crew on, open jobs and non-sample people.
--
-- The signature changes, so the old function is dropped and the new one made;
-- a client still calling with (p_query, p_limit) by name is answered by the
-- new one, whose extra arguments default to null.

DROP FUNCTION IF EXISTS public.search_suite(text, integer);

CREATE FUNCTION public.search_suite(p_query text, p_limit integer DEFAULT 30, p_project uuid DEFAULT NULL, p_board text DEFAULT NULL)
 RETURNS TABLE(kind text, id uuid, project_id uuid, title text, detail text, rank real)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  with words as (
    -- Words are whatever sits between spaces and punctuation ("mara_okafor",
    -- "INT." and "night-shift" all work), each matched as a word start.
    select to_tsquery('simple'::regconfig, string_agg(w || ':*', ' & ')) as q
      from regexp_split_to_table(lower(coalesce(p_query, '')), '[^[:alnum:]]+') w
     where w <> ''
  ),
  mine as (
    select p.id from public.projects p where p.creator_id = (select auth.uid())
    union
    select c.project_id from public.project_crew c
     where c.user_id = (select auth.uid()) and coalesce(c.status, 'confirmed') = 'confirmed'
  ),
  hits as (
    (select 'project'::text as kind, p.id, p.id as project_id, p.title, p.description as detail,
            ts_rank(to_tsvector('simple'::regconfig, p.title || ' ' || coalesce(p.description, '')), w.q)
              + case when to_tsvector('simple'::regconfig, p.title) @@ w.q then 1 else 0 end
              + case when p.id = p_project then 3 else 0 end as rank
       from words w join public.projects p on p.id in (select id from mine)
      where to_tsvector('simple'::regconfig, p.title || ' ' || coalesce(p.description, '')) @@ w.q
      order by rank desc limit 6)
    union all
    (select 'script', s.id, s.project_id, s.title,
            case when to_tsvector('simple'::regconfig, s.title) @@ w.q then null
                 else ts_headline('simple'::regconfig, coalesce(s.content, ''), w.q, 'StartSel="",StopSel="",MaxWords=14,MinWords=6,MaxFragments=1') end,
            ts_rank(to_tsvector('simple'::regconfig, coalesce(s.content, '')), w.q)
              + case when to_tsvector('simple'::regconfig, s.title) @@ w.q then 1 else 0 end
              + case when s.project_id = p_project then 3 else 0 end
       from words w join public.scripts s on (s.project_id in (select id from mine) or s.created_by = (select auth.uid()))
      where to_tsvector('simple'::regconfig, s.title) @@ w.q
         or to_tsvector('simple'::regconfig, coalesce(s.content, '')) @@ w.q
      order by 6 desc limit 6)
    union all
    (select 'scene', sc.id, sc.project_id, coalesce(sc.heading, sc.title), sc.note,
            ts_rank(to_tsvector('simple'::regconfig, coalesce(sc.heading, sc.title) || ' ' || coalesce(sc.note, '')), w.q) + 0.5
              + case when sc.project_id = p_project then 3 else 0 end
       from words w join public.scenes sc on sc.project_id in (select id from mine) and sc.removed_at is null
      where to_tsvector('simple'::regconfig, coalesce(sc.heading, sc.title) || ' ' || coalesce(sc.note, '')) @@ w.q
      order by 6 desc limit 6)
    union all
    (select 'character', ch.id, s.project_id, ch.name, ch.description,
            ts_rank(to_tsvector('simple'::regconfig, ch.name || ' ' || coalesce(ch.description, '')), w.q) + 0.5
              + case when s.project_id = p_project then 3 else 0 end
       from words w join public.script_characters ch on true
       join public.scripts s on s.id = ch.script_id and (s.project_id in (select id from mine) or s.created_by = (select auth.uid()))
      where to_tsvector('simple'::regconfig, ch.name || ' ' || coalesce(ch.description, '')) @@ w.q
      order by 6 desc limit 6)
    union all
    (select 'media', m.id, m.project_id, m.title, m.notes,
            ts_rank(to_tsvector('simple'::regconfig, m.title || ' ' || coalesce(m.notes, '')), w.q) + 0.5
              + case when m.project_id = p_project then 3 else 0 end
              + case when p_board is not null and m.board = p_board then 1 else 0 end
       from words w join public.media m on m.project_id in (select id from mine)
      where to_tsvector('simple'::regconfig, m.title || ' ' || coalesce(m.notes, '')) @@ w.q
      order by 6 desc limit 6)
    union all
    (select 'location', l.id, l.project_id, l.name, l.notes,
            ts_rank(to_tsvector('simple'::regconfig, l.name || ' ' || coalesce(l.notes, '')), w.q) + 0.5
              + case when l.project_id = p_project then 3 else 0 end
       from words w join public.project_locations l on l.project_id in (select id from mine)
      where to_tsvector('simple'::regconfig, l.name || ' ' || coalesce(l.notes, '')) @@ w.q
      order by 6 desc limit 6)
    union all
    (select 'document', d.id, d.project_id, d.title, d.notes,
            ts_rank(to_tsvector('simple'::regconfig, d.title || ' ' || coalesce(d.notes, '')), w.q) + 0.5
              + case when d.project_id = p_project then 3 else 0 end
       from words w join public.project_documents d on d.project_id in (select id from mine)
      where to_tsvector('simple'::regconfig, d.title || ' ' || coalesce(d.notes, '')) @@ w.q
      order by 6 desc limit 6)
    union all
    (select 'task', t.id, t.project_id, t.title, null::text,
            ts_rank(to_tsvector('simple'::regconfig, t.title), w.q) + 0.5
              + case when t.project_id = p_project then 3 else 0 end
       from words w join public.project_tasks t on t.project_id in (select id from mine)
      where to_tsvector('simple'::regconfig, t.title) @@ w.q
      order by 6 desc limit 6)
    union all
    (select 'note', n.id, n.project_id, left(n.body, 120), null::text,
            ts_rank(to_tsvector('simple'::regconfig, n.body), w.q)
              + case when n.project_id = p_project then 3 else 0 end
       from words w join public.post_notes n on n.project_id in (select id from mine)
      where to_tsvector('simple'::regconfig, n.body) @@ w.q
      order by 6 desc limit 6)
    union all
    (select 'item', it.id, it.project_id, it.label, it.kind,
            ts_rank(to_tsvector('simple'::regconfig, it.label || ' ' || it.kind)
                      || jsonb_to_tsvector('simple'::regconfig, it.fields, '["string", "numeric"]'), w.q) + 0.5
              + case when it.project_id = p_project then 3 else 0 end
       from words w join public.project_items it on it.project_id in (select id from mine)
      where (to_tsvector('simple'::regconfig, it.label || ' ' || it.kind)
             || jsonb_to_tsvector('simple'::regconfig, it.fields, '["string", "numeric"]')) @@ w.q
      order by 6 desc limit 6)
    union all
    (select 'job', j.id, j.project_id, j.title, j.role,
            ts_rank(to_tsvector('simple'::regconfig, j.title || ' ' || j.role || ' ' || coalesce(j.description, '')), w.q)
       from words w join public.jobs j on j.status = 'open'
      where to_tsvector('simple'::regconfig, j.title || ' ' || j.role || ' ' || coalesce(j.description, '')) @@ w.q
      order by 6 desc limit 6)
    union all
    (select 'person', pr.id, null::uuid, pr.username, pr.role,
            ts_rank(to_tsvector('simple'::regconfig, pr.username || ' ' || coalesce(pr.role, '')), w.q)
       from words w join public.profiles pr on not pr.is_sample
      where to_tsvector('simple'::regconfig, pr.username || ' ' || coalesce(pr.role, '')) @@ w.q
      order by 6 desc limit 6)
  )
  -- Context: what is in the project open now leads, and a library item on the
  -- board in view leads within the Library; both are in each group's own rank,
  -- so a group's six are the ones that lead.
  select h.kind, h.id, h.project_id, h.title, h.detail, h.rank::real as rank
    from hits h
   order by 6 desc, h.title
   limit least(greatest(coalesce(p_limit, 30), 1), 60);
$function$;
REVOKE ALL ON FUNCTION public.search_suite(text, integer, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_suite(text, integer, uuid, text) TO authenticated;
