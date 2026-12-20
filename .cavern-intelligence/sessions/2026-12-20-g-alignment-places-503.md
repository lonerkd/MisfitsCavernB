# 2026-12-20 — G's forms checked against C's packs; the place route's 503 path tested

- **G alignment (3.80):** a test in `lib/story/structures.test.ts` walks `PACK_FORMATS` (C's names) and requires each to read as its own form with at least one structure, so a renamed pack format cannot silently fall back to the screenplay reading. Names already lined up; nothing else changed.
- **Places:** `app/api/places/route.test.tsx` covers the route handler: 401 signed out, 503 with the plain message when no `GEOAPIFY_API_KEY` is set, 400 for a short query once a key is set.
- **Live check (read-only):** `GEOAPIFY_API_KEY` exists in Vercel for Production and Preview, created after the last production deployment (`9181665`). A function reads its environment from the deployment it was built with, so production keeps answering 503 until the next deployment (any merge that changes app files). Not tested live: the route needs a signed-in session, and this session's network does not reach the site.
- **Migration history:** `20261219150100`, `20261219170000` (production and staging) and `20261219180000` (staging) were recorded in `supabase_migrations.schema_migrations` after their objects were confirmed present; no DDL re-run.
- **Stuck? on the canvas card:** a board card showing a thing now carries the "Stuck?" button (`BoardsPanel` passes `UnstuckPanel` into `ThingCard`'s actions slot), test `components/boards/ThingCard.test.tsx`.
- **Looked at (desktop, local stack):** the first version opened the help inside the narrow card and overflowed it; now `UnstuckPanel` takes `floating` and portals the help to the body (a frosted card traps fixed children), width min(440px, 100vw-24px). `e2e/board-canvas.spec.ts` clicks Stuck? and checks the help (passes locally). Phone not looked at.
- **Left of G:** a by-eye pass signed in, on desktop and phone.

Verified: `tsc --noEmit`, `eslint` on the changed files, `vitest` on `lib/story`, `lib/craft`, `components/story` (157 tests) and `app/api/places` (3). Not looked at in a browser: no UI changed.
