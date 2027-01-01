# 2027-01-01: e2e green, #1884 closed, STATE handoff refreshed

Full e2e run 53105570261 on `main` finished **green on all five shards** (shard 3 first died starting its local Docker stack — infra flake, no tests ran — then passed on rerun of the failed job). `e2e-red` #1884 was closed manually with that evidence because the workflow's resolve job only runs on the schedule event, so a manually dispatched green run does not auto-close it.

The failures it surfaced and the fixes that landed before it:
- #1917: `apiRoute` collection-route 500 (`/api/v1/projects`, `/api/v1/me`), `agents` spec invalid crew role and token locator, help-page redirect settle waits, phone-landscape Money heading title.
- #1920: `SegmentedControl`/`TabStrip`/Studio tab reveal used `scrollIntoView`, so the lazy AgentsSection on `/settings` pulled the whole window to docY≈11,000 under smooth scrolling; strips now adjust only their own `scrollLeft`.

STATE.md updated only: production-through line now `20270101061500` (the five 2027-01-01 migrations, drift runs listed), "five migrations" staging sentence, open issues (#1884 closed, #1911 remaining boxes noted as minor/collective with resolved boxes ticked in the issue), and the Scheduled e2e known-issues bullet (run 53105570261 green; shard-3 Docker flake + rerun noted).

Verified: docs/STATE only; `npm run sync-intel` after the note. No code change in this PR.
