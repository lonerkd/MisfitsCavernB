-- Admin platform health (A3, the part that needs no management credential): what the database itself can say about
-- its size, so the trim-versus-Pro call has evidence on one page. Egress and Realtime are metered by Supabase and
-- are not readable from inside the database; the page says so.
CREATE FUNCTION public.admin_platform_usage()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not internal.caller_is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'database_bytes', pg_database_size(current_database()),
    'storage_bytes', coalesce((select sum(coalesce((o.metadata->>'size')::bigint, 0)) from storage.objects o), 0),
    'storage_objects', (select count(*) from storage.objects),
    'users', (select count(*) from public.profiles),
    'largest_tables', coalesce((
      select jsonb_agg(jsonb_build_object('name', t.name, 'bytes', t.bytes) order by t.bytes desc)
      from (
        select c.relname::text as name, pg_total_relation_size(c.oid) as bytes
          from pg_class c join pg_namespace n on n.oid = c.relnamespace
         where n.nspname = 'public' and c.relkind = 'r'
         order by pg_total_relation_size(c.oid) desc limit 8) t), '[]'::jsonb));
end;
$function$;
REVOKE ALL ON FUNCTION public.admin_platform_usage() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_platform_usage() TO authenticated, service_role;
