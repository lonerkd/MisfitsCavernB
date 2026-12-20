-- Admin support: what an admin sees beside a member's thread beyond their profile.
-- Suspension state (suspended_at / suspended_reason are not selectable by `authenticated`) and the projects the
-- member owns or is confirmed crew on. Read-only, admin-gated, one member at a time.
CREATE FUNCTION public.admin_member_overview(p_user uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  result jsonb;
begin
  if not internal.caller_is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'suspended_at', p.suspended_at,
    'suspended_reason', p.suspended_reason,
    'projects', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.id, 'title', x.title, 'relation', x.relation) order by x.title)
      from (
        select pr.id, pr.title, 'owner' as relation from public.projects pr where pr.creator_id = p_user
        union all
        select pr.id, pr.title, 'crew' from public.project_crew c
          join public.projects pr on pr.id = c.project_id
         where c.user_id = p_user and c.status = 'confirmed' and pr.creator_id <> p_user
      ) x), '[]'::jsonb))
    into result
    from public.profiles p where p.id = p_user;
  if result is null then
    raise exception 'No such user' using errcode = 'P0002';
  end if;
  return result;
end;
$function$;
REVOKE ALL ON FUNCTION public.admin_member_overview(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_member_overview(uuid) TO authenticated, service_role;
