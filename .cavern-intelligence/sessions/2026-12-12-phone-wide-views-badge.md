# 2026-12-12 — Phone: wide views, a spec per surface, the app badge (BACKLOG 3.41, 3.13)

**What changed**
- `components/phone/WideView.tsx`: a "turn your phone" wrapper. On a phone held upright it shows one note ("Turn your phone sideways to see … across the whole screen", Got it, remembered per view in `localStorage` as a device-level thing); held sideways it measures its parent and pulls itself out to the screen's edges, stopping at the body's safe-area padding. Used by the stripboard and Day out of days. Desk: no change.
- `lib/os/usePhone.ts`: no `matchMedia` (jsdom) reads as the desk layout instead of throwing.
- The app icon badge: `lib/pwa/badge.ts` (`syncAppBadge`), the bell syncs it after its first successful load, `forgetThisDevicePush()` clears it on every sign-out path, and a push carries `badge` (the person's unread count, `unreadCount()` in `lib/push/dispatch.ts`) that `public/sw.js` sets or clears next to the notification.
- `e2e/phone-core-surfaces.spec.ts` grew to every surface the phone audit opens (23); `e2e/phone-wide-views.spec.ts` is new.
- `scripts/mobile-audit-baseline.json`: Jobs, Settings, the Lounge and the Studio's post, share and call sheets ratcheted to 0 (the CI audit log of run 48954528458 read them all clean).

**Verified:** unit tests (badge, dispatch, service worker, bell, WideView, Studio production views), typecheck, lint, build. **Not verified here:** the e2e specs and the audit (this cloud container cannot pull the Supabase images or a Chromium; CI's mobile-audit job runs them), and a real iPhone (owner).

**Decided:** the wide view is a note plus an edge-to-edge layout, not a forced rotation (iOS web apps cannot lock orientation).

**Governance (RULES 10):** `e2e-scheduled.yml` gained a `specs` input on `workflow_dispatch`, so new specs can run on a branch in the smoke job without a PR push or a new job (names are checked against `e2e/`). The PR checks run only `page-errors.spec.ts`, so this is how the two phone specs ran before merge.

**Found by the first browser run:** the sideways stripboard stopped 21 px short of each edge (it measured its padded panel's border box); the wide view now measures itself with the margins it has.

**Review (RULES 11, risk/high; code-review skill, medium):** fixed: the open app counted the badge from its list of the newest 30 while a push counted every unread row, so the icon could flip between two numbers (both now use `unreadCount` in `lib/pwa/badge.ts`); the sign-out badge clear now sits inside the two-second limit; the wide view re-measures when the phone is turned the other way round (the notch changes side). Left as they are: a sideways wide view runs over its panel's 1 px border at the screen's edge (cosmetic, for the owner's look on a real iPhone); the per-surface spec stays one test per size (splitting it signs in 46 times).

- **Bundle budget (at merge):** with main of 12 Dec, /welcome measured 409.2 kB against its 409 limit, so the bell and sign-out now load `lib/pwa/badge.ts` on demand (dynamic import); /welcome measured 408.9 kB after.
- **Then /projects/[id]/pitch** measured 542.1 kB against 542 in CI after the 12 Dec main merges (Studio header #1155, portfolio #1153); raised to 543, then superseded by main raising it to 544 (the measured growth came in with main between two runs of this PR whose own diff did not change).
