# 2026-12-26: the events API and the change projection (BACKLOG 3.88, slice 3 read side)

`GET /api/v1/projects/{pid}/events`, the first route of the product API, over the event log applied today. Feed mode
(`after=<cursor>` or `after=start`) reads `project_events_since`, oldest first by `(txid, id)`, and its `next` is never
null; page mode (`before=<id>` or nothing) reads `project_changes`, newest first. A cursor older than the project's
retention horizon is 410 `stale_cursor`. Shapers only (`project_event_access`), outsiders 404, a bearer token 401
`tokens_not_enabled`. Events on rows the reader cannot select now (hidden files, private boards, papers) are dropped
(`lib/changes/visible.ts`).

New shared modules, per the build pack's file list: `lib/api/errors.ts` (one error shape, the Postgres mapping),
`principal.ts`, `scopes.ts`, `schemas.ts`, `lib/supabase/route-session.ts` (the cookie session with a client acting as the
person), `lib/changes/{cursor,columns,projection,visible}.ts`. The projection folds quick runs of edits when read, so the
log stays append-only.

Defaults chosen where the pack's order did not hold: (1) the route ships before the API meter (slice 2b, a migration), so
it is not metered yet; a shaper can already call the same functions through PostgREST, so nothing new is exposed. The
route takes from the meter when 2b lands. (2) `lib/google/server.ts` keeps its own `session()`; the new
`route-session.ts` returns the client too, and Google can move onto it later. (3) The log's policy gates every
`production_records` event on `budget.read`, though most record kinds are readable without it: a contributor without
`budget.read` sees fewer record events than records. Narrower than needed, never wider.

**Not built:** the Changes page and its menu item (they need a browser look against the local stack, which this
container cannot start), the intake endpoints (slice 2c, after 2a and 2b).

**Verified:** see the PR's Verified line.
