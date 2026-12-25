-- The brief catalogue's screen edits a question with a plain UPDATE, so nothing
-- recorded who reworded it, moved it to another phase, changed its answer kind
-- or relabelled a choice. Removing a question or an option is already logged by
-- its function. This logs those four edits when a signed-in person makes them.

CREATE FUNCTION internal.brief_question_edit_log()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  changed jsonb := '{}'::jsonb;
  relabelled jsonb;
begin
  if (select auth.uid()) is null then
    return null;
  end if;
  if new.label is distinct from old.label then
    changed := changed || jsonb_build_object('label', jsonb_build_object('from', old.label, 'to', new.label));
  end if;
  if new.phase is distinct from old.phase then
    changed := changed || jsonb_build_object('phase', jsonb_build_object('from', old.phase, 'to', new.phase));
  end if;
  if new.kind is distinct from old.kind then
    changed := changed || jsonb_build_object('kind', jsonb_build_object('from', old.kind, 'to', new.kind));
  end if;
  select jsonb_agg(jsonb_build_object('option', o->>'id', 'from', o->>'label', 'to', n->>'label')) into relabelled
    from jsonb_array_elements(old.options) o
    join jsonb_array_elements(new.options) n on n->>'id' = o->>'id'
   where n->>'label' is distinct from o->>'label';
  if relabelled is not null then
    changed := changed || jsonb_build_object('options', relabelled);
  end if;
  if changed <> '{}'::jsonb then
    insert into public.audit_logs (user_id, action, resource_type, resource_id, details)
      values ((select auth.uid()), 'admin_edit_brief_question', 'brief_question', new.key, changed);
  end if;
  return null;
end;
$function$;
REVOKE ALL ON FUNCTION internal.brief_question_edit_log() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER brief_question_edit_log AFTER UPDATE OF label, phase, kind, options ON public.brief_questions
  FOR EACH ROW EXECUTE FUNCTION internal.brief_question_edit_log();
