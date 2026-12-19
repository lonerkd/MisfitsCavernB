-- The canvas and tangents (BACKLOG 3.80, workstream D; plans/2026-12-19-creative-core.md).
--
-- A mood board grows into the project's canvas, one tool and not two (decision 4):
--   * a card can now hold any thing the project keeps (a scene, a character, a place, a day, a task, a document, a margin
--     note, a project item such as a track, a guest or a level: anything with an `entities` row), or a person (a profile),
--     besides a library item or a note card. Exactly one of the four, as before exactly one of two;
--   * a line drawn between two cards is a row in `links`, the same graph the card, mentions and search read (no new table);
--   * cards can be grouped in a labelled frame (`mood_board_groups`); a card belongs to at most one frame of its own board;
--   * a board can branch from another (`parent_board_id`) and from the thing it was branched from (`origin_entity_id`), and
--     be folded back in (`folded_at`, set once its cards were copied onto the parent). Within one project only (decision 5):
--     the composite foreign keys keep a branch, its parent and its origin in the board's own project.
--
-- Who may do what does not change: the board's access (20261127000510) decides who sees and edits its cards, and now its
-- frames too. A person card names a profile, which is readable by everyone anyway; it adds nothing a stranger can see.
-- The share link (get_shared_board) now also carries a thing card's kind and label and the board's frames, and leaves
-- person cards out: a public link names no one.

-- 1. What a card can hold.
ALTER TABLE public.mood_board_items ADD COLUMN entity_id uuid;
ALTER TABLE public.mood_board_items ADD COLUMN person_id uuid;
ALTER TABLE public.mood_board_items ADD COLUMN group_id uuid;

ALTER TABLE public.mood_board_items ADD CONSTRAINT mood_board_items_entity_fkey
  FOREIGN KEY (entity_id, project_id) REFERENCES public.entities(id, project_id) ON DELETE CASCADE;
ALTER TABLE public.mood_board_items ADD CONSTRAINT mood_board_items_person_fkey
  FOREIGN KEY (person_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE public.mood_board_items DROP CONSTRAINT mood_board_items_one_thing;
ALTER TABLE public.mood_board_items ADD CONSTRAINT mood_board_items_one_thing
  CHECK (num_nonnulls(media_id, note, entity_id, person_id) = 1);

-- A thing or a person sits on a board once, so a line between two cards means one pair of things.
CREATE UNIQUE INDEX mood_board_items_board_entity_key ON public.mood_board_items USING btree (board_id, entity_id) WHERE entity_id IS NOT NULL;
CREATE UNIQUE INDEX mood_board_items_board_person_key ON public.mood_board_items USING btree (board_id, person_id) WHERE person_id IS NOT NULL;
CREATE INDEX mood_board_items_entity_idx ON public.mood_board_items USING btree (entity_id, project_id);
CREATE INDEX mood_board_items_person_idx ON public.mood_board_items USING btree (person_id);

-- 2. Frames: a labelled region of one board; its cards move with it.
CREATE TABLE public.mood_board_groups (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  board_id uuid NOT NULL,
  project_id uuid NOT NULL,
  label text NOT NULL,
  x real DEFAULT 5 NOT NULL,
  y real DEFAULT 5 NOT NULL,
  w real DEFAULT 40 NOT NULL,
  h real DEFAULT 30 NOT NULL,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT mood_board_groups_pkey PRIMARY KEY (id),
  CONSTRAINT mood_board_groups_id_board_key UNIQUE (id, board_id),
  CONSTRAINT mood_board_groups_board_fkey FOREIGN KEY (board_id, project_id) REFERENCES public.mood_boards(id, project_id) ON DELETE CASCADE,
  CONSTRAINT mood_board_groups_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id) ON DELETE SET NULL,
  CONSTRAINT mood_board_groups_label_check CHECK (char_length(btrim(label)) BETWEEN 1 AND 80),
  CONSTRAINT mood_board_groups_x_check CHECK (x BETWEEN 0 AND 100),
  CONSTRAINT mood_board_groups_y_check CHECK (y BETWEEN 0 AND 100),
  CONSTRAINT mood_board_groups_w_check CHECK (w BETWEEN 5 AND 100),
  CONSTRAINT mood_board_groups_h_check CHECK (h BETWEEN 5 AND 100)
);
CREATE INDEX mood_board_groups_board_idx ON public.mood_board_groups USING btree (board_id, project_id);
CREATE INDEX mood_board_groups_project_idx ON public.mood_board_groups USING btree (project_id);
CREATE INDEX mood_board_groups_created_by_idx ON public.mood_board_groups USING btree (created_by);

-- A card's frame is one of its own board's frames; deleting the frame leaves the card where it is.
ALTER TABLE public.mood_board_items ADD CONSTRAINT mood_board_items_group_fkey
  FOREIGN KEY (group_id, board_id) REFERENCES public.mood_board_groups(id, board_id) ON DELETE SET NULL (group_id);
CREATE INDEX mood_board_items_group_idx ON public.mood_board_items USING btree (group_id, board_id);

ALTER TABLE public.mood_board_groups ENABLE ROW LEVEL SECURITY;
-- The board is read through its own row security (the subquery runs as the caller), so a private board's frames are invisible too.
CREATE POLICY "mood_board_groups view" ON public.mood_board_groups FOR SELECT TO authenticated
  USING (internal.can_access_project(project_id) AND EXISTS (
    SELECT 1 FROM public.mood_boards b WHERE b.id = mood_board_groups.board_id AND b.project_id = mood_board_groups.project_id));
CREATE POLICY "mood_board_groups insert" ON public.mood_board_groups FOR INSERT TO authenticated
  WITH CHECK (internal.can_access_project(project_id) AND created_by = (SELECT auth.uid()) AND EXISTS (
    SELECT 1 FROM public.mood_boards b WHERE b.id = mood_board_groups.board_id AND b.project_id = mood_board_groups.project_id
      AND (b.access = 'open' OR internal.can_shape_project(b.project_id))));
CREATE POLICY "mood_board_groups update" ON public.mood_board_groups FOR UPDATE TO authenticated
  USING (internal.can_access_project(project_id) AND EXISTS (
    SELECT 1 FROM public.mood_boards b WHERE b.id = mood_board_groups.board_id AND b.project_id = mood_board_groups.project_id
      AND (b.access = 'open' OR internal.can_shape_project(b.project_id))))
  WITH CHECK (internal.can_access_project(project_id) AND EXISTS (
    SELECT 1 FROM public.mood_boards b WHERE b.id = mood_board_groups.board_id AND b.project_id = mood_board_groups.project_id
      AND (b.access = 'open' OR internal.can_shape_project(b.project_id))));
CREATE POLICY "mood_board_groups delete" ON public.mood_board_groups FOR DELETE TO authenticated
  USING (internal.can_access_project(project_id) AND EXISTS (
    SELECT 1 FROM public.mood_boards b WHERE b.id = mood_board_groups.board_id AND b.project_id = mood_board_groups.project_id
      AND (b.access = 'open' OR internal.can_shape_project(b.project_id))));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mood_board_groups TO authenticated;
REVOKE ALL ON public.mood_board_groups FROM anon;

CREATE TRIGGER mood_board_groups_touch BEFORE UPDATE ON public.mood_board_groups FOR EACH ROW EXECUTE FUNCTION internal.mood_boards_touch();
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.mood_board_groups FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
ALTER PUBLICATION supabase_realtime ADD TABLE public.mood_board_groups;

-- 3. Tangents: a board branched from another board, and from one thing on it.
ALTER TABLE public.mood_boards ADD COLUMN parent_board_id uuid;
ALTER TABLE public.mood_boards ADD COLUMN origin_entity_id uuid;
ALTER TABLE public.mood_boards ADD COLUMN folded_at timestamp with time zone;
ALTER TABLE public.mood_boards ADD CONSTRAINT mood_boards_parent_fkey
  FOREIGN KEY (parent_board_id, project_id) REFERENCES public.mood_boards(id, project_id) ON DELETE SET NULL (parent_board_id);
ALTER TABLE public.mood_boards ADD CONSTRAINT mood_boards_origin_fkey
  FOREIGN KEY (origin_entity_id, project_id) REFERENCES public.entities(id, project_id) ON DELETE SET NULL (origin_entity_id);
ALTER TABLE public.mood_boards ADD CONSTRAINT mood_boards_not_own_parent CHECK (parent_board_id IS DISTINCT FROM id);
CREATE INDEX mood_boards_parent_idx ON public.mood_boards USING btree (parent_board_id, project_id);
CREATE INDEX mood_boards_origin_idx ON public.mood_boards USING btree (origin_entity_id, project_id);

-- 4. The share link carries what a thing card shows (its kind and label), the frames, and no person cards.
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
        'media', case when m.id is null or m.hidden_at is not null then null else jsonb_build_object(
          'id', m.id, 'kind', m.kind, 'title', m.title, 'storage_path', m.storage_path,
          'external_url', m.external_url, 'mime_type', m.mime_type, 'width', m.width, 'height', m.height) end,
        'entity', case when e.id is null then null else jsonb_build_object('kind', e.kind, 'label', e.label) end,
        'pins', coalesce((
          select jsonb_agg(jsonb_build_object('id', pn.id, 'x', pn.x, 'y', pn.y, 'text', pn.text) order by pn.created_at, pn.id)
          from public.mood_board_pins pn where pn.item_id = i.id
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
