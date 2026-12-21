# 2026-12-21: 3.83's Settings chips line matched against the code

The "section chips are cut off" part of 3.83's small-ones line is already handled in code: the chip row is `overflowX: auto` with `flexShrink: 0` chips (added in #1251, 2026-12-19). The line now says so and keeps the open part (which section Settings lands on). Not looked at in a signed-in browser (needs a session).

Verified: read `app/(suite)/settings/page.tsx` and its history; `npm run sync-intel`. Docs only.
