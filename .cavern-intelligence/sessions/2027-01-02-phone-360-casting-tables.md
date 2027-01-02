# 2027-01-02: the phone at 360 px, Casting, Schedule and the dense tables (3.95 S2, S3, S4)

`scripts/mobile-audit.mjs` now seeds scenes, two dated shoot days and four casting candidates, and `--states` opens 16 more states at 360 px (Casting Board with a role open, Schedule with dated days, ten dense-table tools, two Settings sections). `expectText` makes a state fail loudly when its seeded rows are not on screen, so an empty state cannot pass. New rows are in `scripts/mobile-audit-baseline.json` (all zero); `--check` holds.

Found and fixed: on the Casting Board the note "Add" button wrapped to "Ad / d" at 360 px because the input could not shrink (`components/studio/CastingBoard.tsx`: `minWidth: 0` on the input, `flexShrink: 0` on the button). Looked at in a full-page screenshot before and after.

`e2e/phone-dialogs.spec.ts` (storyboard frame picker) failed at 390 px on "Close sits under the title". The screen is right: the shared dialog chrome (3.72) puts Close in the header corner. The spec now asserts Close is in the header and never covers the title text, and keeps the other actions under the title. Both sizes pass.

Gotcha: a stale `next-server` from an earlier session kept serving an old build on port 3000 and made every control look 42 px; check `pgrep -af next-server` before trusting a run.

Also added the Profile's Projects and Scripts panels; the Share tab has no invite dialog. Not done here: S6 to S8 (other lanes).
