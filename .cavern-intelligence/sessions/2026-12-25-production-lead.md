# Session - 2026-12-25: Production opens on what the project needs next (BACKLOG 3.58 P0)

The front door's lead was the one P0 part still open: grouping, phases, the Post and Story & World tabs and the four overlaps were built. `ProductionLead` now sits at the top of the Production tab: the project brain's ranked needs (`recommend`, the same read the island and the hub use), narrowed to the ones whose fix is a Production view (`lib/brain/production-lead.ts`), at most three, each a button that opens its view. Quiet when nothing is actionable for the viewer or the need was dismissed; the directory, "Your tools" and recents stay below, unchanged. No migration.

**Verified:** typecheck, `lib/brain/production-lead.test.ts` (only Production-view needs, ranked by unblock value, limit, quiet for dismissed or wrong role) and `ProductionTab.test.ts`. Not looked at in a browser.
