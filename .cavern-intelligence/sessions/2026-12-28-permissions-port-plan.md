# Session - 2026-12-28: the permissions redesign, carried to main as a plan

The owner said to finish the Nov 30 permissions redesign (`claude/b4-perms`, `claude/ia-redistribute`, never merged). Measured first: 952 commits behind, 25 files in conflict on a merge, and 94 newer migrations (314 policies) it does not cover. Its migrations assume site data was not live and wipe the capability templates and overrides, which is no longer safe.

This PR brings the design document onto main (`plans/2026-11-30-permissions-redesign.md`, registered in `CANON.md`) with a new §10: the port order, which slices are additive and which drop or delete and so wait for the owner. No code or migration yet. Nothing is deleted from the old branches.

Verified: `npm run sync-intel` passes its check; docs only.
