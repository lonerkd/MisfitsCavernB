# 2026-12-20 — G's forms checked against C's packs; the place route's 503 path tested

- **G alignment (3.80):** a test in `lib/story/structures.test.ts` walks `PACK_FORMATS` (C's names) and requires each to read as its own form with at least one structure, so a renamed pack format cannot silently fall back to the screenplay reading. Names already lined up; nothing else changed.
- **Places:** `app/api/places/route.test.tsx` covers the route handler: 401 signed out, 503 with the plain message when no `GEOAPIFY_API_KEY` is set, 400 for a short query once a key is set.
- **Live check (read-only):** `GEOAPIFY_API_KEY` exists in Vercel for Production and Preview, created after the last production deployment (`9181665`). A function reads its environment from the deployment it was built with, so production keeps answering 503 until the next deployment (any merge that changes app files). Not tested live: the route needs a signed-in session, and this session's network does not reach the site.
- **Migration history:** `20261219150100`, `20261219170000` (production and staging) and `20261219180000` (staging) were recorded in `supabase_migrations.schema_migrations` after their objects were confirmed present; no DDL re-run.
- **Stuck? on the canvas card:** a board card showing a thing now carries the "Stuck?" button (`BoardsPanel` passes `UnstuckPanel` into `ThingCard`'s actions slot), test `components/boards/ThingCard.test.tsx`.
- **Looked at (desktop, local stack):** the first version opened the help inside the narrow card and overflowed it; now `UnstuckPanel` takes `floating` and portals the help to the body (a frosted card traps fixed children), width min(440px, 100vw-24px). `e2e/board-canvas.spec.ts` clicks Stuck? and checks the help (passes locally). Phone not looked at.
- **Left of G:** a by-eye pass signed in, on desktop and phone.

Verified: `tsc --noEmit`, `eslint` on the changed files, `vitest` on `lib/story`, `lib/craft`, `components/story` (157 tests) and `app/api/places` (3). Not looked at in a browser: no UI changed.

## The full e2e run on `main` (run 50587507840, 2026-12-20): what it found

Full tier on `9181665` failed in 4 of 5 shards (10 specs). Five are spec drift after the new UI, fixed here and run green locally (10 tests): `review-audiences` (two "Look" headings), `search` (two matching buttons), `admin-formats` (two "Name" labels), `credit-request` (the press-kit heading is now "Created by"), `auth-validation` (the page removes `oauth_error` from the address once it has shown the message; the message is still asserted).
**Fixed in code, run green locally:** `onset-phone` (the Studio breadcrumb's project link, added by #1270, was 18px tall on a phone: now 40px under 640px) and `phone-sheet` (the writing strip's ten keys at the 44px touch floor are wider than a phone, so More scrolled off: More is now pinned beside the scrolling row).
**Still red, not fixed (#1091 stays open):** `call-sheets` (Send to crew is enabled but a click does nothing on the local stack: no toast, no Issued stamp, status stays Draft; Playwright reports the click done. Looks like a real regression in the issue flow, since #1260 touched the panel; not yet reproduced by hand), `accessibility` (every page, 2.3 min timeout), `mobile` Pocket (2 min timeout). Reproduce one at a time on the local stack.
