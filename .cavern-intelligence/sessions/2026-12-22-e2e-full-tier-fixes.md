# Session - 2026-12-22: the nightly browser tier's failures (nightly review #1379)

Read from runs 51038055504, 50957880835 and 50787989331.

- **On set on a phone (a real regression, #1370):** the breadcrumb's section step became a link and lost the 44 px touch height (the global rule reaches buttons, not links), and its plain look on desktop. `studio-page.module.css` styles the link again.
- **Smoke run:** `webServer` gave up after 120 s with build plus start still running; now 300 s.
- **Caps layer:** the spec read the deck before the Sound button mounted, hovered once, and sent `?` before Caps mode was up. It now waits for each.
- **Seen once, passed on retry, unchanged:** `island-one-popover` (sign-in passed 30 s) and `themes` (nine 24 px icons on the project page). Both passed locally; if they recur, start there.

Verified: `onset-phone`, `island-one-popover` and `themes` passed once; `island-caps-layer` 12 of 12 (twice over), all against a local stack and a production build on Windows with Chromium 1255. The 300 s timeout was not exercised. Typecheck and lint pass (0 errors); unit tests 255 passed, 2 `lib/island/coverage` tests timed out at 5 s on this machine. Not looked at on a real phone.
