# 2026-12-26: the stripboard's one-liner on a phone (4.10)

4.10 listed "look at the one-liner in a browser, phone width included". `e2e/stripboard-reports-phone.spec.ts` opens Prep › Schedule at 390 px with a three-scene script, finds the "One-liner report" group, and checks every button is on screen and the page has no sideways scroll; passed on a production build and the local stack, and the screenshot looked right (Print, the One-liner label and Print suite wrap onto one tidy row). The element and location reports and the PDF and CSV files themselves were not opened.

Verified: the spec against a production build on the local stack; `npm run sync-intel`.

Also 4.13: `e2e/studio-view-offline.spec.ts` opens Prep › Locations once, goes offline, reloads, and expects the Studio's "No connection: this is the copy saved on this device" line (passed on the local stack). It replaces the backlog's "a browser spec for a Studio view opened offline".

Also `e2e/reports-and-diff.spec.ts`. (1) The breakdown's element and location reports: each report's "Print suite" opens its sheet, and its CSV downloads with the project's own rows (Lantern; KITCHEN). The Print / PDF output is the browser's print dialog and was not opened. (2) The revision Diff sheet at 390 px was cut off on the right: the stats and view buttons in its header and the Print / PDF, CSV and Close row at its foot ran past the edge, and its X was off screen. `DiffModal.tsx` header and footer rows now wrap; the spec checks the X belongs to the sheet.
