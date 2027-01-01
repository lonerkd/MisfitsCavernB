-- The performer's own tapes with the character's current name (deep review #1911 P2).
--
-- listMyTapes read public.casting_tape_submissions.character_name directly, which keeps the name typed when the tape was
-- sent; after a character rename (20261215130000) the performer's "My tapes" page showed the old role. This definer
-- function returns only the caller's own rows (auth.uid()) and resolves the name through character_id, falling back to
-- the stored name for an unlinked row. The table's own RLS stays own-row reads for the API; nothing else is exposed.
CREATE OR REPLACE FUNCTION public.my_casting_tapes()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc), '[]'::jsonb)
  from (
    select s.id,
           coalesce(c.name, s.character_name) as character_name,
           s.name, s.url, s.note, s.status, s.created_at
    from public.casting_tape_submissions s
    left join public.characters c on c.id = s.character_id and c.project_id = s.project_id
    where s.user_id = (select auth.uid())
    order by s.created_at desc
    limit 200
  ) t;
$function$;
REVOKE ALL ON FUNCTION public.my_casting_tapes() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_casting_tapes() TO authenticated;
