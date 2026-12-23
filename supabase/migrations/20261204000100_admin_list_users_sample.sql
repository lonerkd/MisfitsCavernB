-- Admin: sample accounts are named as sample on the admin user list.
--
-- admin_list_users already returns every profile — sample accounts
-- included — but nothing on the row said WHICH accounts were sample, so
-- the seeded/demo people were indistinguishable from real members on the
-- one screen the owner manages accounts from (his ask, Dec 3, 2026,
-- alongside the production purge of the demo world). The flag joins the
-- return; the page marks the rows. Nothing else changes: same admin
-- gate, same grants, same order.
DROP FUNCTION public.admin_list_users();
CREATE FUNCTION public.admin_list_users()
 RETURNS TABLE(id uuid, username text, avatar_url text, role text, status text, is_admin boolean, created_at timestamp with time zone, suspended boolean, is_sample boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not internal.caller_is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  return query
    select p.id, p.username, p.avatar_url, p.role, p.status, coalesce(p.is_admin, false), p.created_at, p.suspended_at is not null, coalesce(p.is_sample, false)
    from public.profiles p order by p.created_at desc;
end;
$function$;
REVOKE ALL ON FUNCTION public.admin_list_users() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_users() TO authenticated, service_role;
