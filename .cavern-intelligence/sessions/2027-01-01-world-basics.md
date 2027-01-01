# 2027-01-01 · World basics (4.11)

The World view has a "The basics" block: time period, technology level, magic system, currency and trade, culture and language, each a short plain-text note. Saved on blur to `projects.settings.worldBasics` through `patch_project_settings` (owner only, so crew see them read-only); no migration. They print first in the world notes. Owner's call (recommendation accepted): no weather, season or day/night cycle.

Verified: `e2e/world-basics.spec.ts` and `e2e/world-locations.spec.ts` pass on the local stack; looked at the block in a screenshot at 1280 px. Not verified: a phone width.
