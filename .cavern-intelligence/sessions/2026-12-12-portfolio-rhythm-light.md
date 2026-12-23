# 2026-12-12 — Portfolio: an editorial rhythm and light past the edges (3.58 D2, D3)

Owner, Dec 12: "all the stuff that is half slices completed". The portfolio
redesign's D2 and D3; D1 (the hero and the typographic cover) follows in its
own PR, which the owner previews before it merges.

## Shipped
- **D2, the rhythm** (`lib/portfolio/rhythm.ts`, tested): the showcase is a
  six-column grid on a desk. The first piece leads full width; then a tall
  piece beside four, a pair, a tall piece on the right, a row of three, a wide
  one, in turn. When the pieces left cannot fill the next block they finish in
  full rows (threes and pairs, one alone goes wide), so the grid never ends in
  a hole: the test packs every count from 1 to 40 the way CSS grid's dense
  placement does and checks each row is full. Two pieces pair rather than
  stack two wide ones. A tall piece has no ratio of its own and fills the two
  rows its neighbours set. Phones: the lead and an odd last piece full width,
  the rest two-up. `VideoCard`'s old wide/tall props (never passed) are gone;
  it takes a ratio, or none to fill its cell, and larger titles on big cards.
  `AnimatedSection` takes a `style`, for grid placement.
- **The order was ignored.** The showcase listed pieces newest first and never
  read the pins and order the person set in Manage (3.44's curation), so the
  "lead" was whatever was made last. It now runs `arrange()` first.
- **D3, the light** (`components/ui/AmbientLight.tsx`, tested): a fixed layer
  30% of the screen past every edge with `closest-side` glows that finish
  fading inside it; the page paints no background (the root's `--bg` is the
  dark or the paper), so no scroll, bounce or address-bar resize meets a seam.
  The hero's own gradient box (cut at its edges) is gone. The rule is written
  down in design-tokens.md › Lit pages; carrying it to the landing and home is
  left in 3.58.

## Verified
typecheck, lint, the unit suite, build. The local stack came up in this
container (Docker worked), but it has no Chromium and cannot download one, so
the page was not looked at here; the mobile-audit run on the PR photographs
/portfolio on a phone.
