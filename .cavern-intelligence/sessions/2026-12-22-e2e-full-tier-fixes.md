# Session - 2026-12-22: the nightly browser tier's failures (nightly review #1379)

Read from runs 51038055504, 50957880835 and 50787989331.

- **On set on a phone (a real regression, #1370):** the breadcrumb's section step became a link and lost the 44 px touch height (the global rule reaches buttons, not links), and its plain look on desktop. `studio-page.module.css` styles the link again.
- **Smoke run:** `webServer` gave up after 120 s with build plus start still running; now 300 s.
- **Caps layer and the 24 px stage-map icons:** left to #1383, which fixes their product causes.
- **Seen once, passed on retry, unchanged:** `island-one-popover` (sign-in passed 30 s). It passed once locally.

Verified: `onset-phone` passed once against a local stack and a production build on Windows with Chromium 1255. The 300 s timeout was not exercised. Typecheck passes. Not looked at on a real phone. After CI caught two faults in the first CSS (a hex-looking PR number in a comment; `all: unset` dropping `position`, which spread the link's tap area sideways): design census passes, the phone audit `--check` exits 0, `onset-phone` 2 of 2.
