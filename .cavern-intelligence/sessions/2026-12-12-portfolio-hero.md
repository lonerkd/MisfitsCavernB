# 2026-12-12 — Portfolio: the hero and the typographic cover (3.58 D1)

Owner condition from the Nov 26 spec: the hero is his public face, so this PR
waits on his look at the preview before it merges.

## Shipped
- **The hero leads with the work.** The first screen is a two-column header on
  a desk (`minmax(0,5fr) minmax(0,7fr)`): the person's name, craft, place and
  "Open to work" on the left; the first piece (pins and order from Manage, via
  `arrange`) on the right at 16:9, labelled "Featured". On a phone the two
  stack. The old 56vh band of gradient above the name is gone; the page's own
  light (D3) carries the mood. When only one piece exists the grid below says
  where the others will show and links to Manage.
- **The rest skip the lead.** `desktopRhythm` / `phoneRhythm` take
  `{ lead: false }`: with the hero carrying the first piece, the grid starts
  straight into the tall-beside-four block on a desk and two-up on a phone.
  Tested, including the no-holes packing for every count.
- **A typographic cover** for a piece with no still
  (`components/portfolio/TypeCover.tsx`, rules in `lib/portfolio/type-cover.ts`,
  both tested): the title set large in the piece's own accent (only a real hex
  colour is trusted, anything else uses the theme accent), sized by length and
  container units so it fits any card, the mark in the corner, and a gradient
  whose hue comes from a hash of the title, so a title always looks the same.
  It sets the media palette, so it reads on Paper as on the dark themes. The
  card's own title line is then screen-reader only, so the title is not
  printed twice.

- **Findings from a live pass on a real account**, folded in: (1) a film
  showed twice. A project can reach a portfolio as two rows (its pitch board
  and a credit added from the crew page, or a piece made by hand and the same
  film added from its credit). `showcase()` in `lib/portfolio/curation.ts`
  (tested) shows a piece once when two share a source project, or a title, year
  and kind; the one placed first keeps its place, a later copy with a picture
  shows in its place, and a line under the grid says how many repeats were left
  out and links to Manage, which still lists every row. (2) Blank covers: the
  typographic cover above. (3) Two links said the same thing ("Browse
  portfolios" and "Browse other filmmakers' portfolios"): the second is gone.
  (4) A test project on a real account is that account's data: the page cannot
  tell a test from a film by its name, so the owner removes it in Manage.

## Verified
typecheck, lint, the unit suite, build. No Chromium in this container, so the
owner's preview is the look; the mobile-audit run photographs /portfolio on a
phone.

## Left
The same cover on `/u/<username>` and `/p/<token>`, and the same repeat rule
on `/u/<username>` (3.58, S).
