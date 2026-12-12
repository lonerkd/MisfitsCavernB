# 2026-12-12 — Admins add whole new milestones on the Path (3.63 slice 2)

## Shipped
- **Add a milestone** on Admin › Path, under each stage: the label and hint, the stage, where the work is done (a part of the project page, a Studio tab, section or Production view, or a page of the suite), when it counts as done and, optionally, when it applies (the same condition pickers as an edit), and who usually does it. Each added one can be edited, switched off or deleted.
- Saved as a `milestone:added-<slug>` row in `public.path_rules`. **No migration:** the table's key pattern already takes it. `addedMilestone` (`lib/os/rules/check.ts`) reads a row into the same shape as a shipped milestone and refuses one without a stage, label, place, done-when or crafts; `checkPlace` refuses a page that is not the suite's own (no scheme, no host, no `..`).
- `applyRuleRows` (`lib/os/rules/live.ts`) lays added milestones after the shipped ones of their stage, so the phase panel, the lock screen, readiness and "who does it" all see them on the next page load. An edit that tries to move a shipped milestone to another stage or place is ignored.
- `SECTIONS_BY_TAB` is exported from `lib/os/studio-tabs.ts` so the check and the picker agree on which section sits in which tab.

## Left
- New Guide steps and needs as data (a new fact or reader is still code); per-project changes with packs.

## Verified
- `lib/os/rules` (38) and `components/admin/AddedMilestone.test.tsx` (2) pass: an added milestone joins after the stage's shipped ones, is done when its condition holds, can apply only by the brief, is dropped when off, incomplete, misnamed or pointed outside the suite; every picker choice and every shipped place passes the place check.
- Not verified: Admin › Path in a browser (needs an admin account and the local stack, which this cloud container cannot start).
