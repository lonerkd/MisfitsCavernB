# 2026-12-21: stage one's reports cannot be read back on the Hobby plan

Checked with the Vercel runtime-log reader for production (team `peters-projects`, project `misfits-cavern-b`): the last 55 minutes hold no function logs at all (quiet hour), and the tool states Hobby keeps one hour of logs. The CSP report endpoint (#1316) writes one stdout line per report, so anything older than an hour is gone and "a week of reports" (3.81) cannot be collected as built. Recorded in 3.81 with the safest design (a daily per-host counter table, written by the route with the service role, admin-read only; solo migration with a persona test) and a no-migration stop-gap (a scheduled harvest of the logs). Not built here: the table is a migration, which rides solo and waits for the migrations lane.

Also checked since #1337: #1335 (design batch 6) and #1340, #1336, #1339 are merged; main CI green on `28c8d9d2`; backlog 3.84 now says three CodeQL results remain (all for Peter's Security-tab dismissal, listed in `2026-12-21-peter-taps.md` item 5). Nothing dismissed.

Verified: read the runtime-log counts for production (empty window) and the tool's retention note; `npm run sync-intel`. Docs only.
