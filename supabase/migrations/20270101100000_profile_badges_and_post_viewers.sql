-- Badges on a profile, and who a hub post is shown to (owner, 2026-12-27: "admins should have badges on their profile ...
-- status like owner, vip, repo contributor, supporter"; What's new shown by who the viewer is).
--
--   profile_badges   one row per person and badge: owner, admin, vip, contributor (repo), supporter. Every signed-in person
--                    reads them (they show on profiles); only admins grant or remove them.
--   hub_posts.viewer who sees a published post: everyone signed in, supporters (any badge), contributors (contributor,
--                    owner) or admins. Admins always see everything, drafts included, as before.
--   kind 'feature'   a post on the Features page (what the suite can do, for people signed in).
-- A post with a narrower viewer cannot be marked important or be an incident: both notify every account (the announce
-- functions treat an incident as loud), which would leak the title and first words to people who may not read it. Persona test: tests/integration/profile-badges.test.ts.

CREATE TABLE public.profile_badges (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  badge text NOT NULL CHECK (badge IN ('owner', 'admin', 'vip', 'contributor', 'supporter')),
  granted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, badge)
);
CREATE INDEX profile_badges_granted_by_idx ON public.profile_badges (granted_by);
ALTER TABLE public.profile_badges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profile badges read" ON public.profile_badges FOR SELECT TO authenticated USING (true);
CREATE POLICY "profile badges insert" ON public.profile_badges FOR INSERT TO authenticated WITH CHECK (internal.caller_is_admin());
CREATE POLICY "profile badges delete" ON public.profile_badges FOR DELETE TO authenticated USING (internal.caller_is_admin());
REVOKE ALL ON public.profile_badges FROM anon;
GRANT SELECT, INSERT, DELETE ON public.profile_badges TO authenticated;

ALTER TABLE public.hub_posts DROP CONSTRAINT hub_posts_kind_check;
ALTER TABLE public.hub_posts ADD CONSTRAINT hub_posts_kind_check CHECK (kind IN ('update', 'guide', 'incident', 'case_study', 'feature'));
ALTER TABLE public.hub_posts ADD COLUMN viewer text NOT NULL DEFAULT 'everyone' CHECK (viewer IN ('everyone', 'supporters', 'contributors', 'admins'));
ALTER TABLE public.hub_posts ADD CONSTRAINT hub_posts_narrow_not_important CHECK (viewer = 'everyone' OR (NOT important AND kind <> 'incident'));

DROP POLICY "hub posts read" ON public.hub_posts;
CREATE POLICY "hub posts read" ON public.hub_posts FOR SELECT TO authenticated
  USING (
    internal.caller_is_admin()
    OR (
      published_at IS NOT NULL AND published_at <= now()
      AND (
        viewer = 'everyone'
        OR (viewer = 'contributors' AND EXISTS (
          SELECT 1 FROM public.profile_badges b
          WHERE b.user_id = (select auth.uid()) AND b.badge IN ('contributor', 'owner')))
        OR (viewer = 'supporters' AND EXISTS (
          SELECT 1 FROM public.profile_badges b
          WHERE b.user_id = (select auth.uid()) AND b.badge IN ('supporter', 'vip', 'contributor', 'owner')))
      )
    )
  );

-- An agent (a sandboxed caller acting for a person) gets no access to badges, as it gets none to hub posts.
CREATE POLICY "agent scope" ON public.profile_badges AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT internal.current_agent()) IS NULL) WITH CHECK ((SELECT internal.current_agent()) IS NULL);
