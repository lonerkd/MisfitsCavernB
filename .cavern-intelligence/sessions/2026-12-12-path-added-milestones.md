# 2026-12-12 — Admins add whole new milestones and Guide steps on the Path (3.63 slice 2)

## Shipped
- **Add a milestone** on Admin › Path, under each stage: the label and hint, the stage, where the work is done (a part of the project page, a Studio tab, section or Production view, or a page of the suite), when it counts as done and, optionally, when it applies (the same condition pickers as an edit), and who usually does it. Each added one can be edited, switched off or deleted.
- Saved as a `milestone:added-<slug>` row in `public.path_rules`. **No migration:** the table's key pattern already takes it. `addedMilestone` (`lib/os/rules/check.ts`) reads a row into the same shape as a shipped milestone and refuses one without a stage, label, place, done-when or crafts; `checkPlace` refuses a page that is not the suite's own (no scheme, no host, no `..`).
- `applyRuleRows` (`lib/os/rules/live.ts`) lays added milestones after the shipped ones of their stage, so the phase panel, the lock screen, readiness and "who does it" all see them on the next page load. An edit that tries to move a shipped milestone to another stage or place is ignored.
- **Add a Guide step**, under each phase of the Guide steps tab: the title, the checklist line, an optional tip and why, the hours, the phase, where the work is done, the milestone it follows (shipped or added; or "ticked by hand"), which guides it is in (all, or picked) and who it is for (everyone, or picked departments). Saved as `step:added-<slug>`; `addedStep` (`lib/os/rules/check.ts`) reads it into a step's shape, `addedStepRules()` (`live.ts`) lists the ones in force, and `computeGuide` adds them after the workflow's own steps, each in its phase. A hand tick on an added step is stored like any other (`project_guide_ticks.step_key` takes the name). A shipped step's row is read for its title, hours and words only, so an edit cannot move it.
- `SECTIONS_BY_TAB` is exported from `lib/os/studio-tabs.ts` so the check and the picker agree on which section sits in which tab.

## Left
- New needs as data (a new fact or reader is still code); per-project changes with packs.

## Verified
- `lib/os/rules`, `lib/guides` and `components/admin` (100 together) pass: an added milestone joins after the stage's shipped ones, is done when its condition holds, can apply only by the brief, is dropped when off, incomplete, misnamed or pointed outside the suite; every picker choice and every shipped place passes the place check. An added step joins every guide (or only the picked ones, or only the picked departments' crew guide) after its phase's steps, ticks by hand or follows its milestone, and is dropped when off, incomplete or misnamed; the form saves only a step the Guide can read.
- Not verified: Admin › Path in a browser (needs an admin account and the local stack, which this cloud container cannot start).

## Page weight

The path rules engine runs in the client brain on the project page, the projects list and the Lounge, so reading added milestones and steps there costs about 1.5 kB. `SECTIONS_BY_TAB` moved to a data-only `lib/os/studio-tab-sections.ts` (main has its own `studio-sections.ts` for the Studio's seven sections) so the checker no longer pulls in the Studio's address logic (that saved about 0.6 kB), and `performance-budget.json` was raised on purpose for the rest: /studio 454 to 456, /lounge 438 to 440 and /projects/[id] 531 to 532.
