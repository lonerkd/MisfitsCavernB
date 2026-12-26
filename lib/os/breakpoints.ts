// The page-width scale (BACKLOG 3.58 S3): three widths, and every `@media` width in the suite is meant to be one of them.
// CSS cannot read a variable inside `@media`, so the scale lives here, in the doc (`design-tokens.md`) and in
// `lib/os/breakpoints.test.ts`, which fails on a new width outside the set.
//   phone   <= 760   (the phone's layout; the island's pill takes over, the rail narrows)
//   tablet  <= 960   (two columns fold to one; side panels stack)
//   desk    >= 1100  (the wide layouts open)
export const PHONE_MAX = 760;
export const TABLET_MAX = 960;
export const DESK_MIN = 1100;
export const PAGE_WIDTHS = [PHONE_MAX, TABLET_MAX, DESK_MIN] as const;
