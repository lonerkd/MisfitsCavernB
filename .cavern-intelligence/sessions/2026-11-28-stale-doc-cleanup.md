# 2026-11-28 stale-doc cleanup, after a plan-versus-code audit

Six read-only agents (the cheap model, no code run) compared all 30 plans and the wishlist and upgrade items with the code. Each stale claim below was checked against the code by hand before the doc was edited.

**Fixed (docs):** the reveal gate's audience matrix and the role map said YouTube and blog formats were missing and the registry had seven (it has ten: `video-script`, `prose` and `game-script` exist); plan 26 now says `scenes.cast_list` is dropped and names the owner step (drop `internal.cast_list_backup` about 2026-12-17); the notification plan's "next slices" list marks the held-push flush and the shoot-soon permit notice built; the community plan says `/community` is superseded by `/`; the two-panes plan marks the wide-screen offer built; three plans named flags (`ad_copywriting`, `guest_review`, `entity_cards`) that are gone from `lib/flags.ts`; the wishlist ranking no longer says nothing is built; STATE's wishlist line no longer lists casting photos and the audition day, or characters' cards and arcs, as left; backlog 3.50 step 2's "nothing reads it yet" and 4.8's PR reference.

**Fixed (two lines of code, behaviour unchanged except one visible string):** `lib/ad/export.ts`'s header named `lib/ad/exportPdf.ts`, which does not exist (the PDF goes through the print kit); the Production accountant's toolkit gap said there was no cash flow and no Excel export, but `CashFlowSection` and `lib/studio/budget-sheet.ts` exist, so it now says what is true.

**Recorded, not fixed:** BACKLOG 3.56 holds the gaps the audit found that the code confirms (the half-done graph cutover, guest review for scripts only, the editor page and its hooks, dynamic step config, the phone and sound deep links, the cavern, notification timing, play, role capabilities, the link layer, the portfolio, and the wishlist items needing nothing outside). The agents checked that code exists, not that it passes; confirm each in the code before building it.

**Verified:** typecheck, `lib/roles` and `lib/ad` unit tests, `sync-intel`, `bible`. Docs plus two strings: nothing to look at in a browser.
