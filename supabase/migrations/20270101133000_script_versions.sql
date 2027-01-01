-- Version history for scripts (BACKLOG 4.12; owner, 2026-12-27 and 2027-01-01: yes, keep the newest 50 autosaves, named versions are
-- never pruned, and crew who only read do not see the history). A new table, additive: nothing is dropped, deleted or rewritten.
--
-- `script_versions` holds a script's own earlier texts: an 'autosave' the editor writes as a writer works, or a 'named' version a
-- writer labels. Who can do what follows the script's own write right, `internal.can_write_script` (the author of a personal script,
-- or `script.write` on a project): only those people read, add and prune it; an outsider and a read-only crew member see nothing.
-- There is no UPDATE: a saved text never changes. The newest 50 autosaves per script are kept by `save_script_version`, which is an
-- invoker function (no new SECURITY DEFINER), and it skips an autosave equal to the newest version.

CREATE TABLE public.script_versions (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  script_id uuid NOT NULL REFERENCES public.scripts(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.projects(id) ON DELETE CASCADE,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  kind text NOT NULL CHECK (kind IN ('autosave', 'named')),
  label text NOT NULL DEFAULT '' CHECK (char_length(label) <= 200),
  content text NOT NULL CHECK (char_length(content) <= 5000000)
);
CREATE INDEX script_versions_script_idx ON public.script_versions (script_id, created_at DESC);
CREATE INDEX script_versions_project_idx ON public.script_versions (project_id);
CREATE INDEX script_versions_created_by_idx ON public.script_versions (created_by);

-- The project is the script's, never a value the client sends.
CREATE FUNCTION internal.script_versions_stamp()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  select s.project_id into new.project_id from public.scripts s where s.id = new.script_id;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.script_versions_stamp() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER script_versions_stamp BEFORE INSERT ON public.script_versions
  FOR EACH ROW EXECUTE FUNCTION internal.script_versions_stamp();

ALTER TABLE public.script_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "script versions read" ON public.script_versions FOR SELECT TO authenticated
  USING (internal.can_write_script(script_id));
CREATE POLICY "script versions add" ON public.script_versions FOR INSERT TO authenticated
  WITH CHECK (internal.can_write_script(script_id));
-- Pruning: a writer may remove an autosave (the function keeps the newest 50); a named version is removed only by the person who saved it.
CREATE POLICY "script versions remove" ON public.script_versions FOR DELETE TO authenticated
  USING (internal.can_write_script(script_id) AND (kind = 'autosave' OR created_by = (select auth.uid())));
-- An agent (a sandboxed caller acting for a person) gets no access to a script's history: the table is not in the agent scope map.
CREATE POLICY "agent scope" ON public.script_versions AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT internal.current_agent()) IS NULL) WITH CHECK ((SELECT internal.current_agent()) IS NULL);

REVOKE ALL ON public.script_versions FROM anon, authenticated;
GRANT SELECT, DELETE ON public.script_versions TO authenticated;
GRANT INSERT (script_id, kind, label, content) ON public.script_versions TO authenticated;

-- Saves a version of a script's text and returns its id; an autosave equal to the newest version saves nothing and returns null.
-- A label makes it a named version; without one it is an autosave, and only the newest 50 autosaves of the script are kept.
CREATE FUNCTION public.save_script_version(p_script uuid, p_content text, p_label text DEFAULT NULL)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  named boolean := nullif(btrim(coalesce(p_label, '')), '') is not null;
  newest text;
  vid uuid;
begin
  if not named then
    select v.content into newest from public.script_versions v where v.script_id = p_script order by v.created_at desc, v.id desc limit 1;
    if found and newest is not distinct from p_content then return null; end if;
  end if;
  insert into public.script_versions (script_id, kind, label, content)
    values (p_script, case when named then 'named' else 'autosave' end, case when named then btrim(p_label) else '' end, p_content)
    returning id into vid;
  if not named then
    delete from public.script_versions d where d.id in (
      select v.id from public.script_versions v where v.script_id = p_script and v.kind = 'autosave' order by v.created_at desc, v.id desc offset 50);
  end if;
  return vid;
end;
$function$;
REVOKE ALL ON FUNCTION public.save_script_version(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_script_version(uuid, text, text) TO authenticated, service_role;
