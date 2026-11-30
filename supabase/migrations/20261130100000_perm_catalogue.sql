-- Permissions redesign, step 1: the catalogue (plan: .cavern-intelligence/plans/2026-11-30-permissions-redesign.md).
--
--  * `capabilities`: 23 named capabilities, one per thing a person may do in an area. `media.approve` is gone (its meaning is
--    `media.curate` and `review.approve`). Site data is not live (owner, 2026-11-30), so templates and overrides are rebuilt.
--  * `tier_capabilities`: what an access level gives, whatever the craft. The lead's `crew.hire` is one row by design: the
--    owner may want it gone ("a project's lead shouldn't be hiring").
--  * `craft_capabilities`: every craft's template, rebuilt.
--  * `production_record_kinds`: each department-record kind and the capabilities that read and write it (was a CHECK list).
--  * `internal.member_has_capability(project, user, capability)`: the one implementation. `has_capability` asks it for the
--    caller; definer code that answers for someone else (alerts, notices) asks it directly.
--  * `internal.can_write_script(script)`: a personal script's author, or `script.write` on the script's project.
--  * `internal.require_capability(project, capability)`: raises 42501 with HINT 'capability:<key>' so the interface can name
--    the permission.
-- No policy reads the new pieces yet except through `has_capability`; the following migrations move each area onto them.

-- ── The catalogue ──────────────────────────────────────────────────────────────────────────────────────────────────────
DELETE FROM public.crew_capability_overrides;
DELETE FROM public.craft_capabilities;
DELETE FROM public.capabilities;

INSERT INTO public.capabilities (key, label, area, edits) VALUES
  ('project.setup',      'Set up the project',                    'Project',   true),
  ('project.contribute', 'Add to the project''s shared lists',     'Project',   true),
  ('project.comment',    'Comment and take notes',                'Project',   false),
  ('script.write',       'Write the script and story',            'Script',    true),
  ('breakdown.write',    'Tag the breakdown',                     'Breakdown', true),
  ('shots.write',        'Plan shots',                            'Shots',     true),
  ('schedule.write',     'Edit the schedule',                     'Schedule',  true),
  ('callsheet.issue',    'Issue call sheets',                     'Schedule',  true),
  ('locations.write',    'Edit locations',                        'Locations', true),
  ('media.write',        'Add to the library and boards',         'Media',     true),
  ('media.curate',       'Curate the library and locked boards',  'Media',     true),
  ('share.publish',      'Publish share links',                   'Sharing',   true),
  ('budget.read',        'See the budget',                        'Budget',    false),
  ('budget.write',       'Run the budget',                        'Budget',    true),
  ('casting.read',       'See casting submissions',               'Casting',   false),
  ('casting.decide',     'Decide casting',                        'Casting',   true),
  ('paperwork.read',     'See paperwork',                         'Paperwork', false),
  ('paperwork.write',    'Run paperwork',                         'Paperwork', true),
  ('crew.hire',          'Hire onto the project',                 'Crew',      true),
  ('post.write',         'Work on post',                          'Post',      true),
  ('review.request',     'Send work for review',                  'Review',    true),
  ('review.approve',     'Approve cuts and versions',             'Review',    true),
  ('release.write',      'Run the release',                       'Release',   true);

-- ── What an access level gives ─────────────────────────────────────────────────────────────────────────────────────────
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

-- ── Every craft's template ─────────────────────────────────────────────────────────────────────────────────────────────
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
WHERE t.craft IN (SELECT name FROM public.crafts);

-- ── Department-record kinds ────────────────────────────────────────────────────────────────────────────────────────────
CREATE TABLE public.production_record_kinds (
  kind text PRIMARY KEY,
  write_capability text NOT NULL REFERENCES public.capabilities(key) ON UPDATE CASCADE,
  -- null: anyone who can open the project reads it.
  read_capability text REFERENCES public.capabilities(key) ON UPDATE CASCADE
);
ALTER TABLE public.production_record_kinds ENABLE ROW LEVEL SECURITY;
CREATE POLICY "record kinds view" ON public.production_record_kinds FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "record kinds admin insert" ON public.production_record_kinds FOR INSERT TO authenticated WITH CHECK (internal.caller_is_admin());
CREATE POLICY "record kinds admin update" ON public.production_record_kinds FOR UPDATE TO authenticated USING (internal.caller_is_admin()) WITH CHECK (internal.caller_is_admin());
CREATE POLICY "record kinds admin delete" ON public.production_record_kinds FOR DELETE TO authenticated USING (internal.caller_is_admin());

INSERT INTO public.production_record_kinds (kind, write_capability, read_capability) VALUES
  ('purchaseOrders', 'budget.write', 'budget.read'),
  ('claims',         'budget.write', 'budget.read'),
  ('safety',         'schedule.write', NULL),
  ('risks',          'schedule.write', NULL),
  ('comms',          'schedule.write', NULL),
  ('rehearsals',     'schedule.write', NULL),
  ('scouts',         'locations.write', NULL),
  ('permits',        'locations.write', NULL),
  ('directorNotes',  'script.write', NULL),
  ('extras',         'casting.decide', NULL),
  ('vfxShots',       'post.write', NULL),
  ('editorial',      'post.write', NULL),
  ('cues',           'post.write', NULL),
  ('spotting',       'post.write', NULL),
  ('gear',           'project.contribute', NULL),
  ('wraps',          'project.contribute', NULL),
  ('cameraReports',  'project.contribute', NULL),
  ('soundReports',   'project.contribute', NULL),
  ('mediaOffloads',  'project.contribute', NULL),
  ('stills',         'project.contribute', NULL),
  ('costumes',       'project.contribute', NULL),
  ('makeup',         'project.contribute', NULL),
  ('scriptNotes',    'project.contribute', NULL);

-- The kind list is now this table: a new kind cannot ship without its capabilities.
ALTER TABLE public.production_records DROP CONSTRAINT production_records_kind_check;
ALTER TABLE public.production_records ADD CONSTRAINT production_records_kind_fkey
  FOREIGN KEY (kind) REFERENCES public.production_record_kinds(kind) ON UPDATE CASCADE;

-- ── The one implementation ─────────────────────────────────────────────────────────────────────────────────────────────
-- Does `uid` hold `cap` on project `pid`?
--   the project's creator: every capability;
--   a confirmed crew member of a project that is not private: the union of their access level's template and each of their
--   crafts' templates, then the owner's override for that capability wins, then the ceiling (a viewer never holds a
--   capability that edits);
--   anyone else, an unknown capability, or no user: no.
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
        and pc.status = 'confirmed'
        and p.visibility <> 'private'
        and (not k.edits or pc.role in ('lead', 'contributor'))
        and coalesce(
              (select o.granted from public.crew_capability_overrides o
                where o.project_id = pc.project_id and o.user_id = pc.user_id and o.capability = cap),
              exists (select 1 from public.tier_capabilities t where t.tier = pc.role and t.capability = cap)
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

-- A crew status of null used to count as confirmed; make it impossible so the rule above needs no coalesce.
UPDATE public.project_crew SET status = 'confirmed' WHERE status IS NULL;
ALTER TABLE public.project_crew ALTER COLUMN status SET NOT NULL;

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
CREATE OR REPLACE FUNCTION internal.budget_check_over(p_project uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  planned numeric;
  spent numeric;
  titled text;
begin
  -- A project being deleted cascades its lines and spend through here; there is nothing left to alert about.
  if not exists (select 1 from public.projects p where p.id = p_project) then return; end if;
  select coalesce(sum(b.amount + b.fringe_amount), 0) into planned from public.budget_items b where b.project_id = p_project;
  select coalesce(sum(e.amount), 0) into spent from public.expenses e where e.project_id = p_project;
  insert into public.budget_alerts (project_id) values (p_project) on conflict (project_id) do nothing;

  if planned > 0 and spent > planned then
    -- Atomic: only the statement that flips armed -> alerted sees a row back, so two racing writes notify once.
    update public.budget_alerts set alerted = true, alerted_at = now() where project_id = p_project and not alerted;
    if not found then return; end if;
    select p.title into titled from public.projects p where p.id = p_project;
    begin
    insert into public.notifications (user_id, type, title, body, link, created_by)
    select distinct r.uid, 'budget',
           'Over budget: ' || left(coalesce(titled, 'a project'), 120),
           'Committed and paid spend has passed the planned budget. Open Money for the figures.',
           '/studio?project=' || p_project::text || '&tab=production&view=money',
           null::uuid
    from (
      select p.creator_id as uid from public.projects p where p.id = p_project and p.creator_id is not null
      union
      -- Everyone who holds budget.write.
      select pc.user_id from public.project_crew pc
       where pc.project_id = p_project and internal.member_has_capability(p_project, pc.user_id, 'budget.write')
    ) r;
    exception when others then
      -- An alert must never block the money write that caused it. But it must not be lost either: the flag was set above, so
      -- put it back, and the next money write tries the notification again instead of staying silent until spend drops.
      update public.budget_alerts set alerted = false, alerted_at = null where project_id = p_project;
    end;
  else
    -- Back at or under the plan (or no plan): re-arm, so the next crossing notifies again.
    update public.budget_alerts set alerted = false, alerted_at = null where project_id = p_project and alerted;
  end if;
end;
$function$;

-- Every foreign key has an index on its leading column (tests/integration/index-hygiene.test.ts).
CREATE INDEX production_record_kinds_write_capability_idx ON public.production_record_kinds USING btree (write_capability);
CREATE INDEX production_record_kinds_read_capability_idx ON public.production_record_kinds USING btree (read_capability);
CREATE INDEX production_records_kind_idx ON public.production_records USING btree (kind);
