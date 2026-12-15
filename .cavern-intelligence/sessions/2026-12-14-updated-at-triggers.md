# 2026-12-14 — updated_at moves on every change (offline guard, 3.65)

The offline write queue refuses a queued edit when the row changed online since it was made, by sending `updated_at=lte.<made-at>`. That only works if `updated_at` moves on every change. Backlog 3.65 (3) asked for an audit of tables with the column and no trigger.

**Audit.** Read-only SQL on production (columns named `updated_at`, then triggers whose function sets `new.updated_at`) and the same read over the schema fingerprint plus migrations (the unit test). Nine tables had the column and nothing that bumps it: `campaigns`, `character_cards`, `jobs`, `portfolio_projects`, `project_beats`, `script_characters`, `script_metadata`, `story_interviews`, `worlds`. Several writers do not set the column by hand (`campaigns.update(patch)`, `project_beats`, `script_characters`), so an online change to those rows was invisible to the guard and an old offline edit overwrote it. Seven more tables are exempt on purpose, each single-writer or database-maintained: `discord_integrations`, `entities`, `google_accounts`, `google_tokens`, `reading_memory`, `spotify_connections`, `writing_days`.

**Fix.** Migration `20261214120000_updated_at_bump_triggers.sql`: a `BEFORE UPDATE` trigger on each of the nine running the existing `internal.ad_touch_updated_at()` (security invoker, only sets `NEW.updated_at := now()`; no new function, grant or policy). Fingerprint gains nine lines (3808 to 3817 objects). `lib/studio/updated-at-triggers.test.ts` reads the fingerprint and the migrations and fails any public table with `updated_at` that has no bumping trigger and no named reason, so the next table cannot repeat this.

**Apply:** production then staging from the file as written, then dispatch `production-drift.yml`.

**Worth knowing.** A first audit query matched triggers whose function merely *mentions* `updated_at` and missed `portfolio_projects` (its moderation guard mentions it but does not set it); the test checks for an assignment, which is the stricter and correct reading.

Not verified: the migration was not run on a local stack (a cloud container cannot pull the Supabase images); CI's `database` job runs it and compares the fingerprint. No browser look: nothing a person sees changes except that an offline edit to these tables can now be refused with the existing notice when the row changed online.
