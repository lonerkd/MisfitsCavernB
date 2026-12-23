-- Open entity kinds (Project OS slice 5, BACKLOG 3.63): a thing in a project that is not a scene, a character, a place or a day.
-- A podcast episode, a guest, a game level, an interview, an idea: each is a row here with a kind (a short slug the project's
-- pack or its owner names), a label, and its own fields (a jsonb object, so depth needs no schema change). A trigger gives each
-- one an `entities` row under its own id, so it has a card, can be attached to anything, and is found by the same search and
-- the same links as a scene.
--
-- Who may do what mirrors `links`, the other thing the whole crew shapes: anyone who can open the project reads and adds an item,
-- anyone who can open it edits an item's label, fields and order, and only its creator or someone who shapes the project
-- removes it. The kind and the project never change after insert (column grants). The built-in kinds keep their own tables
-- (a custom kind cannot be called `scene` or `note`, so it cannot pass for one, or dodge the `note` and `brand_rule` read rules).

CREATE TABLE public.project_items (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (
    kind ~ '^[a-z][a-z0-9_]{1,31}$'
    AND kind NOT IN ('scene', 'character', 'location', 'shoot_day', 'task', 'document', 'media', 'deliverable', 'ad_reference', 'brand_rule', 'note')
  ),
  label text NOT NULL CHECK (char_length(btrim(label)) BETWEEN 1 AND 200),
  fields jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(fields) = 'object' AND octet_length(fields::text) <= 16000),
  sort_order integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX project_items_project_kind_idx ON public.project_items (project_id, kind, sort_order);
CREATE INDEX project_items_created_by_idx ON public.project_items (created_by);
CREATE TRIGGER project_items_touch_updated_at BEFORE UPDATE ON public.project_items
  FOR EACH ROW EXECUTE FUNCTION internal.ad_touch_updated_at();

ALTER TABLE public.project_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "project items read" ON public.project_items FOR SELECT TO authenticated
  USING (internal.can_access_project(project_id));
CREATE POLICY "project items insert" ON public.project_items FOR INSERT TO authenticated
  WITH CHECK (internal.can_access_project(project_id) AND created_by = (select auth.uid()));
CREATE POLICY "project items update" ON public.project_items FOR UPDATE TO authenticated
  USING (internal.can_access_project(project_id))
  WITH CHECK (internal.can_access_project(project_id));
CREATE POLICY "project items delete" ON public.project_items FOR DELETE TO authenticated
  USING (created_by = (select auth.uid()) OR internal.can_shape_project(project_id));
REVOKE ALL ON public.project_items FROM anon, authenticated;
GRANT SELECT, DELETE ON public.project_items TO authenticated;
GRANT INSERT (project_id, kind, label, fields, sort_order) ON public.project_items TO authenticated;
GRANT UPDATE (label, fields, sort_order) ON public.project_items TO authenticated;

ALTER PUBLICATION supabase_realtime ADD TABLE public.project_items;

-- The entity layer takes any well-formed kind (only triggers write it), not a fixed list.
ALTER TABLE public.entities DROP CONSTRAINT entities_kind_check;
ALTER TABLE public.entities ADD CONSTRAINT entities_kind_check CHECK (kind ~ '^[a-z][a-z0-9_]{1,31}$');

CREATE OR REPLACE FUNCTION internal.entity_sync()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  j jsonb;
  k text;
  lbl text;
begin
  if tg_op = 'DELETE' then
    delete from public.entities where id = old.id;
    return old;
  end if;
  j := to_jsonb(new);
  k := case tg_table_name
    when 'scenes' then 'scene'
    when 'characters' then 'character'
    when 'project_locations' then 'location'
    when 'shoot_days' then 'shoot_day'
    when 'project_tasks' then 'task'
    when 'project_documents' then 'document'
    when 'media' then 'media'
    when 'script_annotations' then 'note'
    when 'project_items' then j->>'kind'
  end;
  lbl := case tg_table_name
    when 'scenes' then (j->>'scene_number') || '. ' || coalesce(nullif(btrim(j->>'heading'), ''), j->>'title', '')
    when 'shoot_days' then 'Day ' || (j->>'day_number')
    when 'characters' then j->>'name'
    when 'project_locations' then j->>'name'
    when 'project_items' then coalesce(nullif(btrim(j->>'label'), ''), 'Untitled')
    when 'script_annotations' then coalesce(nullif(btrim(regexp_replace(j->>'text', '\s+', ' ', 'g')), ''), 'Note')
    else coalesce(nullif(btrim(regexp_replace(j->>'title', '@\[([^\]]*)\]\([0-9a-fA-F-]{36}\)', '@\1', 'g')), ''), 'Untitled')
  end;
  insert into public.entities (id, project_id, kind, label)
  values ((j->>'id')::uuid, (j->>'project_id')::uuid, k, left(coalesce(lbl, ''), 200))
  on conflict (id) do update set label = excluded.label, updated_at = now()
  where public.entities.label is distinct from excluded.label;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.entity_sync() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER entity_sync AFTER INSERT OR UPDATE OF label ON public.project_items
  FOR EACH ROW EXECUTE FUNCTION internal.entity_sync();
CREATE TRIGGER entity_sync_delete AFTER DELETE ON public.project_items
  FOR EACH ROW EXECUTE FUNCTION internal.entity_sync();
