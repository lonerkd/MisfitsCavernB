# 2027-01-01 — the Path is the one list of steps (3.57)

Owner (2026-12-28): next up, guide, milestones and the map must not overlap or repeat.

The guide's steps and the phase panel's milestones stay separate data with their own ticks; nothing in the database or in any tick changed. A guide step that stands for a milestone already carries that milestone's tick (`GuideStep.milestone`, new, read-only), so the Path lists it once, as the step. The milestones no step stands for now join their phase in the Path's "Every step" list (`MilestoneList` `only`), with their hint, detail line (the crew's "Still to confirm" among them), progress bar and Go link, and the phase's count includes them.

When the guide is set up, the phase panel no longer draws a second list: it keeps its actions (move phase, gates, change format, the toolkit), the phase's count, a line "every step is in the Path below" (links to `#guide`) and the one milestone that is next. With no guide set up (or put away, or guidance off) it draws the whole list as before, since it is then the only list.

Left: the next milestone's explanation still shows in the phase panel and in the Next press; that is the same step said three times at the top of the page, a design call for the owner's eye.

Verified: typecheck, eslint and unit tests (engine, MilestoneList, guides, path); `e2e/guides.spec.ts`, `phases`, `phase-lock`, `finishing-path` and `onset-day-path` (11 passed) on a production build against the local stack; looked at the page at 1280 px with the guide set up: the phase panel is short, the Path's Pre-Production list shows the steps and then the milestones.
