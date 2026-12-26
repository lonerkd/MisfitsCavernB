# 2026-12-26: 3.22's version-diff line was stale

BACKLOG 3.22 listed version diff as a caller that parses once and should read with the reading context. `lib/scriptos/compare.ts` does not use `parseScript` at all, by design (its header: typing lines by structure costs far less than the decoder's roughly 150 ms a script, and a comparison reads two). Nothing to move; the entry now says so. 3.63's next buildable step (the scene bundle, paperwork and money joining `project_state`) changes a SQL function, so it is a migration and is left for the coordinator's call.

**Verified:** `npm run sync-intel` regenerates the index; docs only.
