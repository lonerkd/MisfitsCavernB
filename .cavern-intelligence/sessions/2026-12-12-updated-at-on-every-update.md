# 2026-12-12 — updated_at moves on every update, so the offline guard sees every change (3.65)

Owner Dec 12: "up to u on the rest… then cont w work". The offline queue
sends a queued edit or delete with `updated_at=lte.<when it was made>`, so a
newer online change wins. 3.65 (offline point 3) found tables whose
`updated_at` never moved on update, where the guard saw nothing.

## Shipped
- Migration `20261212000800_updated_at_on_every_update.sql`: the standard
  `BEFORE UPDATE` trigger (`public.update_updated_at()`) on the thirteen
  tables a signed-in person can update that had the column and no trigger:
  campaigns, character_cards, discord_integrations, jobs, portfolio_projects,
  project_beats, reading_memory, script_characters, script_metadata,
  spotify_connections, story_interviews, worlds, writing_days. Found by a
  catalog query against the local stack, not by reading migrations.
- A write that sends its own `updated_at` (several do, from the device clock)
  now gets the server's time, which is what the guard compares against.
- Test `updated-at-triggers.test.ts`: a catalog check that fails when a new
  updatable table with `updated_at` has no trigger setting it, and a beat edit
  sent with an old `updated_at` that comes back at the server's time. The 33
  integration files touching these tables: 215 passed.
- `conventions.md` §8 names the rule.

## For the owner
Paste `20261212000800` into the SQL editor, production then staging, then
dispatch the drift check.
