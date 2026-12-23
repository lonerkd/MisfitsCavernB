# Financing, insurance policy and distribution trackers (2026-12-06)

Three launch-checklist gaps, one change: the project page (owner only, like the festival tracker) gets three lists stored in `projects.settings.deals` (no migration): financing (pursuing, committed, received, declined; secured total), insurance policies (quoted, bound, expired; "expires in N days" warning) and distribution/sales (pitched, offer, signed, declined; "answer due" watch). Read defensively in `lib/projects/deals.ts`. Delete asks through `useConfirm`.

Also corrected the launch checklist: music clearance was already built (the cue sheet licence tracker), so its line said Partial wrongly.

Left: a delivery schedule per distributor, deliverable spec checks, and moving these into records crew can read if the owner wants producers to edit them.
