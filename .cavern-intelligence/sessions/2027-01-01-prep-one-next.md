# 2027-01-01 — one "next" at the top of a Prep tool (3.57)

Owner (2026-12-28): the same guidance must not stack. Found by the island thread: on Breakdown, the Production lead ("Next up": three brief questions, "Brief · Development: 0 of 7 answered — next: Genre", with a button to the view already open) sat directly above the Breakdown's own lead, "Next in Pre-Production".

A tool that leads with its own list of what is owed now says so (`useOwnsLead`, Breakdown's readiness lead when it has read) and `ProductionLead` stands down for as long as it is on screen. The brief's open questions the strip carried are still asked in place (Breakdown's "Genre" card sits under the lead) and stay in the Path's "Shaping this project". Other Production tools keep the strip.

Left: #1948 puts "Why this?" on the Next press; the strip and the Next press are otherwise untouched here. Readiness, the Schedule and other tools that lead with their own list can call `useOwnsLead` when they get one.

Verified: typecheck, eslint and `components/studio/production` unit tests pass; `e2e/breakdown.spec.ts`, `breakdown-noticed` and `breakdown-doubt` (3 passed) on a production build against the local stack; looked at Breakdown at 1280 px on a pre-production project: before, a three-line "Next up" card above "Next in Pre-Production"; after, only the latter.
