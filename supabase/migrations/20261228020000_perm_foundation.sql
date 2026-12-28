-- Permissions redesign, part 1 and 2 (plan: .cavern-intelligence/plans/2026-11-30-permissions-redesign.md §10).
--
-- Additive: nothing is dropped, deleted or rebuilt, and no one's access changes.
--  * `capabilities.live`: a key exists before any rule reads it; `live = false` keeps it out of `my_capabilities`, the
--    catalogue the interface shows and the tier templates, so no switch is offered that does nothing (RULES 1). An area's
--    migration sets its keys live when its rules move onto them.
--  * Nine new keys (live = false) and their craft templates.
--  * `tier_capabilities`: what an access level gives, whatever the craft; read only for live keys.
--  * `internal.member_has_capability(project, user, capability)`: the one implementation, for any user; `has_capability`
--    now asks it for the caller. Same answer as before for every live key (tiers grant no live key yet; a null crew status
--    still counts as confirmed).
--  * `internal.can_write_script(script)` and `internal.require_capability(project, capability)` (42501, HINT
--    'capability:<key>'), for the area migrations that follow.

ALTER TABLE public.capabilities ADD COLUMN live boolean NOT NULL DEFAULT true;

INSERT INTO public.capabilities (key, label, area, edits, live) VALUES
  ('project.setup',      'Set up the project',                    'Project',   true,  false),
  ('project.contribute', 'Add to the project''s shared lists',     'Project',   true,  false),
  ('project.comment',    'Comment and take notes',                'Project',   false, false),
  ('shots.write',        'Plan shots',                            'Shots',     true,  false),
  ('media.curate',       'Curate the library and locked boards',  'Media',     true,  false),
  ('share.publish',      'Publish share links',                   'Sharing',   true,  false),
  ('crew.hire',          'Hire onto the project',                 'Crew',      true,  false),
  ('post.write',         'Work on post',                          'Post',      true,  false),
  ('release.write',      'Run the release',                       'Release',   true,  false)
ON CONFLICT (key) DO NOTHING;

CREATE TABLE public.tier_capabilities (
  tier text NOT NULL CONSTRAINT tier_capabilities_tier_check CHECK (tier IN ('lead', 'contributor', 'viewer')),
  capability text NOT NULL REFERENCES public.capabilities(key) ON UPDATE CASCADE ON DELETE CASCADE,
  PRIMARY KEY (tier, capability)
);
CREATE INDEX tier_capabilities_capability_idx ON public.tier_capabilities USING btree (capability);
ALTER TABLE public.tier_capabilities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tier capabilities view" ON public.tier_capabilities FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "tier capabilities admin insert" ON public.tier_capabilities FOR INSERT TO authenticated WITH CHECK (internal.caller_is_admin());
CREATE POLICY "tier capabilities admin delete" ON public.tier_capabilities FOR DELETE TO authenticated USING (internal.caller_is_admin());

INSERT INTO public.tier_capabilities (tier, capability) VALUES
  ('viewer', 'project.comment'),
  ('contributor', 'project.comment'), ('contributor', 'project.contribute'),
  ('lead', 'project.comment'), ('lead', 'project.contribute'),
  -- The one row to delete if a lead should not hire (owner, 2026-11-30).
  ('lead', 'crew.hire');

INSERT INTO public.craft_capabilities (craft, capability)
SELECT t.craft, k
FROM (VALUES
  ('Writer',                       ARRAY['script.write','media.write','review.request']),
  ('Story editor',                 ARRAY['script.write','media.write','review.request','share.publish']),
  ('Showrunner',                   ARRAY['project.setup','script.write','breakdown.write','media.write','media.curate','share.publish','review.request','review.approve','budget.read','casting.read','crew.hire','release.write']),
  ('Story producer',               ARRAY['project.setup','script.write','media.write','share.publish','review.request','casting.read']),
  ('Director',                     ARRAY['project.setup','script.write','shots.write','media.write','media.curate','share.publish','review.request','review.approve','casting.read','casting.decide']),
  ('First assistant director',     ARRAY['breakdown.write','shots.write','schedule.write','callsheet.issue','media.write']),
  ('Second assistant director',    ARRAY['schedule.write','callsheet.issue','media.write']),
  ('Script supervisor',            ARRAY['breakdown.write','media.write']),
  ('Producer',                     ARRAY['project.setup','breakdown.write','schedule.write','callsheet.issue','locations.write','media.write','media.curate','share.publish','budget.read','budget.write','casting.read','casting.decide','paperwork.read','paperwork.write','crew.hire','review.request','review.approve','release.write']),
  ('Line producer',                ARRAY['breakdown.write','schedule.write','callsheet.issue','locations.write','media.write','share.publish','budget.read','budget.write','casting.read','paperwork.read','paperwork.write','crew.hire','review.request']),
  ('Production manager',           ARRAY['breakdown.write','schedule.write','callsheet.issue','locations.write','media.write','budget.read','budget.write','casting.read','paperwork.read','paperwork.write','crew.hire','review.request']),
  ('Production coordinator',       ARRAY['schedule.write','callsheet.issue','locations.write','media.write','budget.read','casting.read','paperwork.read','paperwork.write','crew.hire']),
  ('Production accountant',        ARRAY['budget.read','budget.write','paperwork.read','paperwork.write']),
  ('Production assistant',         ARRAY['media.write']),
  ('Location manager',             ARRAY['locations.write','media.write','paperwork.read','paperwork.write']),
  ('Casting director',             ARRAY['casting.read','casting.decide','media.write','paperwork.read','crew.hire']),
  ('Director of photography',      ARRAY['shots.write','media.write','budget.read']),
  ('Camera operator',              ARRAY['shots.write','media.write']),
  ('First assistant camera',       ARRAY['media.write']),
  ('Second assistant camera',      ARRAY['media.write']),
  ('Steadicam operator',           ARRAY['media.write']),
  ('Drone operator',               ARRAY['media.write']),
  ('DIT',                          ARRAY['media.write']),
  ('Stills photographer',          ARRAY['media.write']),
  ('Gaffer',                       ARRAY['media.write','budget.read']),
  ('Key grip',                     ARRAY['media.write','budget.read']),
  ('Electrician',                  ARRAY['media.write']),
  ('Grip',                         ARRAY['media.write']),
  ('Production sound mixer',       ARRAY['media.write','budget.read']),
  ('Boom operator',                ARRAY['media.write']),
  ('Sound designer',               ARRAY['media.write','post.write','budget.read']),
  ('Re-recording mixer',           ARRAY['media.write','post.write']),
  ('Production designer',          ARRAY['breakdown.write','media.write','media.curate','budget.read']),
  ('Art director',                 ARRAY['breakdown.write','media.write','budget.read']),
  ('Set decorator',                ARRAY['breakdown.write','media.write']),
  ('Prop master',                  ARRAY['breakdown.write','media.write']),
  ('Costume designer',             ARRAY['breakdown.write','media.write','budget.read']),
  ('Wardrobe assistant',           ARRAY['media.write']),
  ('Makeup artist',                ARRAY['breakdown.write','media.write']),
  ('Hair stylist',                 ARRAY['breakdown.write','media.write']),
  ('SFX makeup artist',            ARRAY['breakdown.write','media.write']),
  ('Editor',                       ARRAY['post.write','media.write','review.request']),
  ('Assistant editor',             ARRAY['post.write','media.write']),
  ('Colorist',                     ARRAY['post.write','media.write']),
  ('VFX artist',                   ARRAY['post.write','media.write']),
  ('Motion designer',              ARRAY['post.write','media.write']),
  ('Post supervisor',              ARRAY['post.write','media.write','media.curate','share.publish','review.request','review.approve','budget.read']),
  ('Composer',                     ARRAY['post.write','media.write']),
  ('Music supervisor',             ARRAY['post.write','media.write','budget.read','paperwork.read','paperwork.write']),
  ('Client',                       ARRAY['review.approve']),
  ('Investor',                     ARRAY['budget.read']),
  ('Multi-hyphenate',              ARRAY['media.write']),
  ('Other',                        ARRAY['media.write'])
) AS t(craft, ks), unnest(t.ks) AS k
WHERE t.craft IN (SELECT name FROM public.crafts)
  -- Only the keys this migration adds: a template row for a key a rule already reads would change access today.
  AND k IN (SELECT key FROM public.capabilities WHERE NOT live)
ON CONFLICT DO NOTHING;

CREATE FUNCTION internal.member_has_capability(pid uuid, uid uuid, cap text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select uid is not null and exists (select 1 from public.capabilities k where k.key = cap) and (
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

CREATE OR REPLACE FUNCTION internal.has_capability(pid uuid, cap text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select internal.member_has_capability(pid, (select auth.uid()), cap);
$function$;

CREATE OR REPLACE FUNCTION public.my_capabilities(pid uuid)
 RETURNS text[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(array_agg(k.key order by k.key), '{}')
  from public.capabilities k
  where k.live and internal.has_capability(pid, k.key);
$function$;

-- Can the caller change this script? A personal script: its author. A project script: `script.write` on the project.
CREATE FUNCTION internal.can_write_script(sid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.scripts s
    where s.id = sid and (
      (s.project_id is null and s.created_by = (select auth.uid()))
      or (s.project_id is not null and internal.has_capability(s.project_id, 'script.write'))
    )
  );
$function$;
REVOKE ALL ON FUNCTION internal.can_write_script(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION internal.can_write_script(uuid) TO authenticated, service_role;

-- For definer functions: refuse with the permission's name, so the interface can say which one is missing.
CREATE FUNCTION internal.require_capability(pid uuid, cap text)
 RETURNS void
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_label text;
begin
  if internal.has_capability(pid, cap) then
    return;
  end if;
  select label into v_label from public.capabilities where key = cap;
  raise exception 'That needs “%”', coalesce(v_label, cap)
    using errcode = '42501', hint = 'capability:' || cap;
end;
$function$;
REVOKE ALL ON FUNCTION internal.require_capability(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION internal.require_capability(uuid, text) TO authenticated, service_role;

-- The over-budget alert asks the one implementation for each crew member instead of copying it.
