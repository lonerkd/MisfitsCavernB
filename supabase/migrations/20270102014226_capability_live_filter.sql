-- Non-live capability keys hold nothing (deep review #1911 P3).
-- `capabilities.live = false` keys exist before any rule reads them; my_capabilities, the interface catalogue and the
-- tier templates already ignore them, but internal.member_has_capability() answered from the craft template for any
-- key, live or not, so a future rule that went live by accident would grant before it was ready. Gate the key itself:
-- a non-live key is held by nobody (not even the owner through this function; my_capabilities never lists it). Same
-- signature, grants and search_path (body only); this migration only tightens a key nobody can use yet.
CREATE OR REPLACE FUNCTION internal.member_has_capability(pid uuid, uid uuid, cap text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select uid is not null and exists (select 1 from public.capabilities k where k.key = cap and k.live) and (
    exists (select 1 from public.projects p where p.id = pid and p.creator_id = uid)
    or exists (
      select 1
      from public.project_crew pc
      join public.projects p on p.id = pc.project_id
      join public.capabilities k on k.key = cap
      where pc.project_id = pid
        and pc.user_id = uid
        and coalesce(pc.status, 'confirmed') = 'confirmed'
        and p.visibility <> 'private'
        and (not k.edits or pc.role in ('lead', 'contributor'))
        and coalesce(
              (select o.granted from public.crew_capability_overrides o
                where o.project_id = pc.project_id and o.user_id = pc.user_id and o.capability = cap),
              exists (select 1 from public.tier_capabilities t join public.capabilities tk on tk.key = t.capability
                      where t.tier = pc.role and t.capability = cap and tk.live)
              or exists (
                select 1 from public.craft_capabilities cc
                where cc.capability = cap
                  and (cc.craft = pc.craft
                       or cc.craft in (select x.craft from public.project_crew_crafts x
                                        where x.project_id = pc.project_id and x.user_id = pc.user_id))
              )
            )
    )
  );
$function$;
REVOKE ALL ON FUNCTION internal.member_has_capability(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION internal.member_has_capability(uuid, uuid, text) TO service_role;
