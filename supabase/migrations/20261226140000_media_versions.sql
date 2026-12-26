-- Media versions and a per-version approval (BACKLOG 3.91; a default chosen by the lead, 2026-12-25: approval is per
-- version; the owner and leads approve or withdraw it; it changes nothing about who can see the media).
--
-- A version is a numbered, labelled revision of a media item (a link to where that revision lives). At most one version
-- of an item is approved at a time (version_no defaults to 0 and the trigger always replaces it). Everyone who can see the item sees its versions and which one is approved; only
-- people who shape the project add or remove versions, and only the owner and leads approve or withdraw. Nothing here is SECURITY DEFINER.

CREATE TABLE public.media_versions (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  media_id uuid NOT NULL REFERENCES public.media(id) ON DELETE CASCADE,
  version_no integer NOT NULL DEFAULT 0,
  label text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 200),
  external_url text CHECK (external_url IS NULL OR external_url ~ '^https?://'),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz,
  approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  UNIQUE (media_id, version_no)
);
CREATE UNIQUE INDEX media_versions_one_approved ON public.media_versions (media_id) WHERE approved_at IS NOT NULL;
CREATE INDEX media_versions_created_by_idx ON public.media_versions (created_by);
CREATE INDEX media_versions_approved_by_idx ON public.media_versions (approved_by);

-- The number is the next one for the item; the approver is whoever set the approval, never a value the client sends.
CREATE FUNCTION internal.media_versions_stamp()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if tg_op = 'INSERT' then
    select coalesce(max(v.version_no), 0) + 1 into new.version_no from public.media_versions v where v.media_id = new.media_id;
    new.approved_at := null;
    new.approved_by := null;
  elsif new.approved_at is distinct from old.approved_at then
    new.approved_by := case when new.approved_at is null then null else (select auth.uid()) end;
  end if;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.media_versions_stamp() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER media_versions_stamp BEFORE INSERT OR UPDATE ON public.media_versions
  FOR EACH ROW EXECUTE FUNCTION internal.media_versions_stamp();

ALTER TABLE public.media_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "media versions read" ON public.media_versions FOR SELECT TO authenticated
  USING (internal.can_access_project((select m.project_id from public.media m where m.id = media_id)));
CREATE POLICY "media versions add" ON public.media_versions FOR INSERT TO authenticated
  WITH CHECK (internal.can_shape_project((select m.project_id from public.media m where m.id = media_id)));
-- Approving and withdrawing is the owner's and the leads' call, narrower than shaping: a contributor may add versions
-- but cannot set or clear the approval (owner decision on the 3.91 default, 2026-12-26).
CREATE POLICY "media versions approve" ON public.media_versions FOR UPDATE TO authenticated
  USING (
    internal.is_project_creator((select m.project_id from public.media m where m.id = media_id))
    OR exists (select 1 from public.project_crew c join public.media m on m.id = media_id
                where c.project_id = m.project_id and c.user_id = (select auth.uid()) and c.role = 'lead'
                  and coalesce(c.status, 'confirmed') = 'confirmed'))
  WITH CHECK (
    internal.is_project_creator((select m.project_id from public.media m where m.id = media_id))
    OR exists (select 1 from public.project_crew c join public.media m on m.id = media_id
                where c.project_id = m.project_id and c.user_id = (select auth.uid()) and c.role = 'lead'
                  and coalesce(c.status, 'confirmed') = 'confirmed'));
CREATE POLICY "media versions remove" ON public.media_versions FOR DELETE TO authenticated
  USING (internal.can_shape_project((select m.project_id from public.media m where m.id = media_id)));

REVOKE ALL ON public.media_versions FROM anon, authenticated;
GRANT SELECT, DELETE ON public.media_versions TO authenticated;
GRANT INSERT (media_id, label, external_url) ON public.media_versions TO authenticated;
GRANT UPDATE (approved_at) ON public.media_versions TO authenticated;
