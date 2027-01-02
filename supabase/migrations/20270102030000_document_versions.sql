-- Document versions (BACKLOG 3.91 left slice after media versions): a numbered, labelled revision of a paperwork
-- document, mirroring media_versions (20261226170000) with the document's own access gates.
--
-- A version is a numbered, labelled revision of a project document (a link to where that revision lives). At most one
-- version of a document is approved at a time (approved_at/approved_by, stamp trigger always replaces). Reads follow
-- who can read the document (paperwork.read or the named person); adds and removals need paperwork.write (the same gate
-- the documents' own INSERT/DELETE use); approving or withdrawing is the project creator's alone (mirroring media:
-- the owner reviews first, a new version is never approved by itself). Nothing here is SECURITY DEFINER.
-- Guest rendering of an approved document version is not included: the guest-media migration (20270101131000, not yet
-- applied) is the approved-version precedent and stays its own owner-gated step.

CREATE TABLE public.document_versions (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  document_id uuid NOT NULL REFERENCES public.project_documents(id) ON DELETE CASCADE,
  version_no integer NOT NULL DEFAULT 0,
  label text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 200),
  external_url text CHECK (external_url IS NULL OR external_url ~ '^https?://'),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz,
  approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  UNIQUE (document_id, version_no)
);
CREATE UNIQUE INDEX document_versions_one_approved ON public.document_versions (document_id) WHERE approved_at IS NOT NULL;
CREATE INDEX document_versions_document_idx ON public.document_versions USING btree (document_id);
CREATE INDEX document_versions_created_by_idx ON public.document_versions (created_by);
CREATE INDEX document_versions_approved_by_idx ON public.document_versions (approved_by);

-- The number is the next one for the document; the approver is whoever set the approval, never a value the client sends.
CREATE FUNCTION internal.document_versions_stamp()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if tg_op = 'INSERT' then
    select coalesce(max(v.version_no), 0) + 1 into new.version_no from public.document_versions v where v.document_id = new.document_id;
    new.approved_at := null;
    new.approved_by := null;
  elsif new.approved_at is distinct from old.approved_at then
    new.approved_by := case when new.approved_at is null then null else (select auth.uid()) end;
  end if;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.document_versions_stamp() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER document_versions_stamp BEFORE INSERT OR UPDATE ON public.document_versions
  FOR EACH ROW EXECUTE FUNCTION internal.document_versions_stamp();

ALTER TABLE public.document_versions ENABLE ROW LEVEL SECURITY;
-- Reads follow the document: paperwork.read, or the person the document names (like "project_documents read").
CREATE POLICY "document versions read" ON public.document_versions FOR SELECT TO authenticated
  USING (exists (
    select 1 from public.project_documents d
    where d.id = document_id
      and (internal.has_capability(d.project_id, 'paperwork.read') or d.person_id = (select auth.uid()))));
CREATE POLICY "document versions add" ON public.document_versions FOR INSERT TO authenticated
  WITH CHECK (exists (
    select 1 from public.project_documents d
    where d.id = document_id and internal.has_capability(d.project_id, 'paperwork.write')));
-- Approving and withdrawing is the project creator's alone (mirroring media versions).
CREATE POLICY "document versions approve" ON public.document_versions FOR UPDATE TO authenticated
  USING (internal.is_project_creator((select d.project_id from public.project_documents d where d.id = document_id)))
  WITH CHECK (internal.is_project_creator((select d.project_id from public.project_documents d where d.id = document_id)));
CREATE POLICY "document versions remove" ON public.document_versions FOR DELETE TO authenticated
  USING (exists (
    select 1 from public.project_documents d
    where d.id = document_id and internal.has_capability(d.project_id, 'paperwork.write')));

CREATE POLICY "agent scope" ON public.document_versions AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT internal.current_agent()) IS NULL) WITH CHECK ((SELECT internal.current_agent()) IS NULL);

REVOKE ALL ON public.document_versions FROM anon, authenticated;
GRANT SELECT, DELETE ON public.document_versions TO authenticated;
GRANT INSERT (document_id, label, external_url) ON public.document_versions TO authenticated;
GRANT UPDATE (approved_at) ON public.document_versions TO authenticated;
