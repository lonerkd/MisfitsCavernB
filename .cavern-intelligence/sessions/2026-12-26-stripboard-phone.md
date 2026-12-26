# 2026-12-26: the stripboard's one-liner on a phone (4.10)

4.10 listed "look at the one-liner in a browser, phone width included". `e2e/stripboard-reports-phone.spec.ts` opens Prep › Schedule at 390 px with a three-scene script, finds the "One-liner report" group, and checks every button is on screen and the page has no sideways scroll; passed on a production build and the local stack, and the screenshot looked right (Print, the One-liner label and Print suite wrap onto one tidy row). The element and location reports and the PDF and CSV files themselves were not opened.

Verified: the spec against a production build on the local stack; `npm run sync-intel`.

Also 4.13: `e2e/studio-view-offline.spec.ts` opens Prep › Locations once, goes offline, reloads, and expects the Studio's "No connection: this is the copy saved on this device" line (passed on the local stack). It replaces the backlog's "a browser spec for a Studio view opened offline".
