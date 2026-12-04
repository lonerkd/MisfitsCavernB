# 2026-12-04 — The stripboard proposal (D-3 core)

The dispersal audit's third slice, computation first. buildBoard only
groups scenes by shoot days a human already assigned, so an imported
script sits on one placeholder day and the DOOD, call sheets and the
budget's labour all wait on hand-scheduling.

- lib/studio/stripboard-proposal.ts: proposeBoard orders scenes
  location-major (a location's scenes together, day work before night
  work, locations in first-appearance order) and packs them into days of
  a capacity in eighths (default 56 — a seven-page day). A day may run
  into the night; day work never follows a night block inside one day.
  A scene longer than a day stays whole and is flagged over.
- Proving case, THE USEFUL DEAD's real index (184 scenes, 1,771
  eighths, 122 locations): the proposal is 49 days — beside the 52 a
  hand-built location-grouped pass produced (that pass also grouped
  episode-major, which the scene index cannot see). Two naive variants
  were measured and rejected on the same data: one location per day
  proposes 138 days; splitting every day/night flip proposes 73.
- Pure computation only: no surface consumes it yet. It lands as a
  weighted suggestion through the brain's suggestion lane (D-2), and
  approving it there is what will write real shoot days — which unblocks
  the DOOD, call sheets and labour downstream.
