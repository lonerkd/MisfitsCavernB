# 2026-12-10: Design Wave 3 slice 1 — Home split from Landing, island off public pages

Owner order Dec 10 ("go ahead" on design waves 3–7); Wave 3 is the public face. This slice is the
Home/Landing split the audit graded D: signed in, `/` still opened with the marketing hero poster
(mark, tagline, one button), the stats ticker, and only then your day.

**What changed**

- `/` is now two surfaces that never mix. Signed out: the landing (hero, pipeline, live totals,
  ticker, the parts of the suite). Signed in: Home — the resume offer first, a compact product head
  (`components/home/HomeHead.tsx`: the place named, the open project or Your projects as the one
  action, Wave 2 `Button`), your day, jump back in. While the session resolves, neither flashes.
  The X'd "BEGIN YOUR FILM" section was already gone from the code (checked by grep); it stays gone.
- The hero is guest-only (`components/landing/Hero.tsx` no longer takes a signed-in branch), and its
  "View Work" button now goes to the public `/showcase` instead of `/portfolio`, which is
  auth-gated — a guest clicking it bounced to sign-in. Its indigo orb literal became
  `rgba(var(--violet-rgb), …)`.
- No 0/0/0 stat boxes: a platform total of zero gets no tile (`StatsSection`), on top of the
  existing all-zero and small-Creators rules.
- Island off public pages: `islandHidden(pathname, status)` in `lib/island/routes.ts` — the landing
  while signed out or resolving, the showcase whoever is looking, auth, legal, split, shared links.
  `EcosystemTaskbar` uses it; the phone tab bar also hides on `/showcase`. Signed-in Home keeps its
  island. Public `(public)` routes already render without the shell.
- Clipped cards: the module grid's tracks are `minmax(0, 1fr)` so a preview cannot push a tile
  off-edge, and the pipeline section's side padding clamps on a phone.

**Tests:** `HomeHead.test.tsx` (3), `islandHidden` cases in `lib/island/island.test.ts` (4),
zero-tile case in `StatsSection.test.tsx`, and `e2e/home-routing.spec.ts` now pins: signed in, no
tagline and a Home heading; signed out, no island navigation.

**Found and not done (Wave 3 rest):** Showcase still opens with a full-screen particle poster and
copy praising its own tsParticles above the gallery (next slice); portfolio manage still has
raw-URL cover/media fields and the public portfolio needs its cover/play check; press-kit/shared
routing to verify in code. The landing's module previews still show placeholder captions to guests
("Screenplay formatting as you type") — honest, but a real guest preview is a later slice.
