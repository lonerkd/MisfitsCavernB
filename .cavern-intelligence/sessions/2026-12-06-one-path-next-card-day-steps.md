# One Path: the Next card and the shoot-day guide steps (2026-12-06)

- **Guide steps `backup`, `crew-call`, `crew-hours` now tick from data** (BACKLOG 3.57). `readSignals` adds four facts read on the client, like `items`: `offloads`, `offloads_pending` (the project's card-offload records), `my_sheets_seen` (the viewer's call-sheet acknowledgements) and `my_hours` (the viewer's timesheet rows). A read that fails counts as nothing, so a step never ticks on a guess. No migration.
- **The Next card** (`components/guides/NextCard.tsx`) sits above the phase panel on the project page: the guide's current step, a Go link, and "I did this" for a step no data can prove. Same guide view as the Guide panel.
- Tests: `rules.test.ts` pins the three new conditions; the finished-guide test supplies the two per-person facts.
- Not verified: a browser look (the cloud container cannot run the local stack).
- **Not done (needs a migration, a session with Docker):** project-level ticks (a shared table in place of per-person `guide_progress.done`), and hiding a reported media item or portfolio piece (3.14).
