# 2026-12-20: Jobs J3 and J4 were already built

Checked against the code: the board runs on `useJobsBoard`, `JobsFilter`, `SegmentedControl` and `SearchField` (J3); `MyJobCard` has the title-first anatomy and an applied job reads "Applied · <status>" (J4). The two backlog bullets are marked built, so the next session does not rebuild them. Studio 3.75 item 4 (merging Home with the One Path panel) was already narrowed in `2026-12-20-studio-one-home.md` to a layout decision the backlog says to settle with that panel first, so it is left for a design call, not guessed.

Verified: read `app/(suite)/jobs/page.tsx`, `components/jobs/JobCards.tsx`, `lib/jobs/`; `npm run sync-intel`. Docs only.
