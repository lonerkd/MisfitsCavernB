# 2027-01-02 — the phone audit checks for one control over another

`scripts/mobile-audit.mjs` now measures `controlOverlap`: every pair of visible, on-screen links, buttons, tabs and fields is tested, and a pair that shares more than a quarter of the smaller box counts against the ratchet (`scripts/mobile-audit-ratchet.mjs`, `lib/ci/mobile-audit-ratchet.test.ts`). Three rules keep it honest, each found by a first run that flagged 44 views: a fixed or sticky bar and the page are separate layers (the Studio rail scrolls under its bar on purpose); a control laid whole inside another's box (a card link with its action on top, a show-password button in its field) is a designed layer; and a control's box is cut to the scrolling lists that hold it (a Lounge channel scrolled under the footer is not on screen).

Result over all 204 views (portrait, landscape, 360 px, every state): no overlaps, so the baseline needs no row (a missing number reads as 0) and the check is a guard from now on.

Verified: full `node scripts/mobile-audit.mjs --narrow --states` on a build of main with the change, 0 flagged; ratchet unit test 7 passed (1 new).
