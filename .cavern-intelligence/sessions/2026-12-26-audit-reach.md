# Session - 2026-12-26: the keyboard audit reaches every page without a token

`e2e/keyboard-audit.spec.ts` now walks Cast, Crew and Paperwork (production views), Today, Community, Hub, Help, Split, Cavern, Portfolio manage and directory, Terms, Privacy, a project's Changes and all 15 admin pages, on top of what it had; `AUDIT_ONLY=/split,/today` re-runs chosen routes, `AUDIT_DEBUG=1` prints the stops, and the test cap is 30 minutes (the longer list ran past the old 10). Frames (the Spotify embed on Home pages, the Split panes) are removed before tabbing: they are other documents, and a cross-origin embed keeps Tab inside itself, which read as a trap and a missing ring.

**Found and fixed:** the Split divider (`role="separator"`, focusable, resizes with the arrow keys) had `outline: none` and only a background tint on focus. It now draws a 2 px accent ring (`split.module.css`). The other findings were not defects: `/portfolios` and `/admin/departments` reported unreached controls while the page was still loading and were clean when run alone; the frames are explained above.

**Verified:** full audit run on a production build against the local stack (12 findings before, each explained above); the re-runs of `/split`, `/today`, `/portfolios` after the changes. Contrast spec passes on current `main`. Not looked at: the Split divider ring by eye on a phone.
