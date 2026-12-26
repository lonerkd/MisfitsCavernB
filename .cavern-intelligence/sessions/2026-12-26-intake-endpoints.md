# 2026-12-26: the intake endpoints (BACKLOG 3.87 + 3.88, slice 2c)

`POST` and `GET /api/v1/projects/{pid}/intake` and `DELETE /api/v1/projects/{pid}/intake/{id}`, from the owner's build
pack (slices 1 to 3, sections 2.3 to 2.6), on top of the shared API modules of the events endpoint (#1657): the error
shape, the principal, the scopes, the query parser and the route session. The list paging (`lib/api/list.ts`,
`lib/api/cursor.ts`: an opaque cursor, 512 KB pages) is the read surface's (#1659, still open when this was written),
copied byte for byte so the two pull requests merge in either order. New here: `lib/api/meter.ts` (one
`api_take` per request; a refusal is 429 with `Retry-After`, `paused` is 503, a meter that cannot be read is 500, never a
pass), `lib/api/limits.ts` (the weights), `apiRequest` in `lib/api/request.ts` (request id, person, error shape, bytes recorded
after the answer with `after()`; `readJsonBody`: JSON only, 256 KB), and `lib/api/handlers/intake.ts`. A section "The
product API (v1)" in `tools-and-access.md` describes all four routes.

Two changes from the pack. (1) The handlers write intake themselves with the request's client instead of widening
`addIntake` in `lib/supabase/intake.ts`: that module is the browser's (it imports the browser client), so Capture's call
and its tests stay exactly as they were, and the server never loads the browser client. (2) The daily cap is checked
before any insert (all or nothing, with `remaining_today`), and the trigger's `P0001` stays the backstop for a race.

The events route still takes nothing from the meter; adding it there is one line in its route, left to that lane.
Persona tests: `tests/integration/api-intake.test.ts`; unit tests for the meter client and the body schema.

**Verified:** see the PR's Verified line.

**Also:** `main` was red on `scripts/backlog-index.test.mjs` (the generated index had grown past a tenth of the detail
file: 28,844 characters against 28,632). The owner's "Vercel usage" entry in section 1, which the index copies in full,
was a dated history of each time the cap was hit; it is now the same decisions and what is built, in fewer words
(nothing dropped but the retelling), which brings the index back under its limit.
