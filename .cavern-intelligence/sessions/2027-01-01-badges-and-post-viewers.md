# 2027-01-01 · Badges on profiles, and who a hub post is shown to

Owner ask (2026-12-27): What's new shown by who the viewer is, badges on profiles (owner, admin, VIP, repo contributor, supporter), a Features page for signed-in people, public and demo for everyone.

**Built** (migration `20270101100000_profile_badges_and_post_viewers.sql`, unapplied):
- `profile_badges`: signed-in people read, only admins grant or remove (`internal.caller_is_admin()`).
- `hub_posts.viewer` (everyone, supporters, contributors, admins) with one SELECT policy that reads the badges; `hub_posts_narrow_not_important` keeps a narrower post from being important, because an important post notifies every account (the announce functions are definers and were left alone).
- Kind `feature`: a Features tab in the hub feed.
- Admin › Hub posts: a "Shown to" select; Admin › Users: badge chips and a Badges select.
- Persona test `tests/integration/profile-badges.test.ts`; spec `e2e/hub-viewers.spec.ts` (three personas, and giving a badge), looked at on the local stack.

**Not done** (in the backlog detail under the hub leftovers): badges are not shown on public `/u/<name>` pages (`profile_badges` is not granted to `anon`; showing them there is a product call); the repo-contributor badge is given by hand, not from GitHub; a post for a narrower group cannot notify; the public release-notes and marketing view is still the signed-in hub.

Applying the migration to staging then production needs the owner's own yes.
