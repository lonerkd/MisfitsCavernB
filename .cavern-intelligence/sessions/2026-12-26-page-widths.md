# 2026-12-26: the page-width scale, first slice (3.58 S3)

The owner approved the scale (760 phone, 960 tablet, 1100 desk) on 2026-12-25 (proposal: `feed-queue/2026-12-25-s3-scale-contract-proposal.md`).
Built: `lib/os/breakpoints.ts` (the constants) and `lib/os/breakpoints.test.ts`, which fails on any `@media` width in `app/` or `components/` outside the scale unless it is in a
baseline of 29 older widths; the baseline may only shrink (a width moved onto the scale must be deleted from it). Moved: `progress.module.css` 860, `brief.module.css` 900, the
Studio post layout 900 and the breakdown layout 1000 to 960, the shared board's canvas 700 to 760. Nothing else moved: the 820 group is pinned by editor scrollbar tests, the island's
900 and 1000 by its own tests, and the 640 phone group needs its own browser pass.

**Verified:** typecheck, lint, the unit suite. Looked at on the local stack (production build): the project hub at 390, 900 and 1280 px, and Studio › Prep › Breakdown at 390, 900 and 1280 px;
two-column layouts fold to one at 900 and the 1280 layout is unchanged. The brief and the shared board were not opened separately.
