# 2026-12-10: Design Wave 3 slice 2 — Showcase rebuilt, shared lookbook empty state

The audit graded Showcase F: a full-screen particle poster ("IMMERSIVE DESIGN"), then a gallery,
then a "Technical Excellence / NO COMPROMISES" section praising its own tsParticles. Rebuilt
gallery-first; the route, the `get_public_showcase` RPC and the card destinations are unchanged.

**What changed**

- `/showcase` opens with a plain head (Public showcase / Work from the Cavern / one honest line)
  and the gallery directly under it. The particle background, the animated marketing sections and
  the tsParticles copy are gone; the nav is sticky instead of fixed over a 100vh poster, with the
  Wave 2 `Button` as the one call to action.
- Loading, error and empty are three distinct states. Before, an empty array rendered "Nothing
  featured yet" during loading and on RPC error alike — a false empty. Now: skeleton cards while
  loading, an error state that says refresh, and only a genuinely empty feed says nothing is
  featured, with a way in. The row→card mapping is pure and tested (`lib/showcase/feed.ts`):
  stored images via `/m/<id>`, external images as-is, videos only with a thumbnail, every card
  linking to `/shared/<token>`.
- `PhotoGallery`'s grid tracks are `minmax(min(240px, 100%), 1fr)` so cards cannot clip on a
  narrow phone.
- Press-kit/shared verified in code: `/shared/[token]` resolves only through the token RPCs
  (`get_shared_project`, `get_shared_lookbook`, `get_press_kit`), renders a plain missing state
  for a wrong token, and keeps link-shared projects out of search. One gap fixed: a shared project
  with nothing published showed hero then credits with no explanation; it now says no references
  are published yet. Routing itself was not broken. (No live token was opened from this session —
  code and tests only.)
- Portfolio checked in code: the card play button already renders only when `embedSrc` exists
  (the Dec 3 D0 fix), so there is no fake play to remove. Portfolio-manage raw-URL cover/media
  fields remain — that needs a Library picker, the next Wave 3 slice.

**Tests:** `lib/showcase/feed.test.ts` (4); `e2e/route-smoke.spec.ts` showcase case now pins the
head, no tsParticles copy, and no island navigation (the island rule itself lands in slice 1).

Bundle budget: `/welcome` measured 405.3 kB against its 405 kB budget after the shared-chunk shift from this slice; its budget is raised to 406 kB (the script's sanctioned path for intended weight) rather than lazy-loading an unrelated onboarding step inside a public-face PR.
