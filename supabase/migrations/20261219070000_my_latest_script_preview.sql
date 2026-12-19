-- Home's live preview showed the first lines of the script this person edited last, and read the whole script row to do it
-- (`select title, content`; a long draft is a few hundred kilobytes) to show eleven lines. This returns the title and the
-- first 4,000 characters instead. SECURITY INVOKER: the read runs under the caller's own RLS on scripts, exactly as the
-- select it replaces did.
CREATE OR REPLACE FUNCTION public.my_latest_script_preview()
 RETURNS TABLE(title text, head text)
 LANGUAGE sql
 STABLE SECURITY INVOKER
 SET search_path TO ''
AS $function$
  select s.title, left(s.content, 4000)
  from public.scripts s
  where s.last_edited_by = (select auth.uid())
  order by s.updated_at desc
  limit 1;
$function$;
REVOKE ALL ON FUNCTION public.my_latest_script_preview() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_latest_script_preview() TO authenticated, service_role;
