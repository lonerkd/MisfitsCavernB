# 2027-01-01 · 3.45 closed: print and export, one kit

Backlog 3.45 read against the code and closed.

**Built here:** the portfolio one-sheet carries the person's own picture as its mark (the kit's `logo`, top left beside the name; only an https image shows, anything else is dropped by the kit's `safeImage`). Pinned in `lib/portfolio/one-sheet.test.ts`.

**Closed as done or by design:** every tool prints through the kit (`printDocument` or `printHtmlString`), and no `window.open` print page is left; the crew's call page prints itself on purpose (what crew see on a phone). The footer and page numbers being Chromium-only (CSS page-margin boxes) is a browser limit, now written in `conventions.md` §6a instead of sitting in the backlog.

**Moved to the owner list:** a logo by upload (a storage bucket and a public-or-signed call). **Moved to To verify:** the printed pages not yet looked at (pitch with real images, revisions, records sheets past page 1, the one-sheet with a picture) and the scan of a printed QR code.

No migration.

Verified: listed in the PR description.
