# 2026-12-12 — omitted scenes out of the role counts (3.65)

**Omitted scenes in role counts.** `20261207000900` took omitted scenes out of the scene counts, but a character who appears
only in an omitted (or removed) scene still counted as a role. So the Path's "cast complete" waited on a role nobody will shoot,
and "one role left to cast" could name it, or stay quiet because the cut role made it two. Migration
`20261212000200_omitted_scenes_out_of_role_counts.sql` counts a character only through a scene still in the script, in
`project_progress` (`cast_roles`, `cast_roles_cast`; `project_state` reads it) and in `internal.notify_milestones_near`'s casting
branch. Both functions are otherwise unchanged. The client was checked and needs nothing: the character card, intake and the looks
day already join links against the non-omitted scene list. Tests: `phase-signals.test.ts` (a role only in an omitted or a removed
scene changes neither count) and `notice-milestone-near.test.ts` (a cut role neither blocks nor is named). **Apply to production,
then staging, after merge, then the drift check.**

Verified: the two integration files against the local stack after `db reset` (16 tests), the schema fingerprint regenerated (2
lines: the two function bodies).
