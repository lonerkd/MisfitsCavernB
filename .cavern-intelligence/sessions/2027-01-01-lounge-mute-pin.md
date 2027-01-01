# 2027-01-01 — Lounge mute and pin (3.28 a)

Owner yes 2026-12-27 ("Lounge mute/pin"). A channel row in the Lounge rail now has Pin and Mute buttons (on hover or focus; always shown on touch). A pinned channel leads its group and a muted one drops out of every unread count (row, area and total). Both follow the account: `ui_prefs.lounge_muted` and `lounge_pinned`, each a list of at most 100 channel ids.

- Migration `20270102001000_lounge_mute_pin_prefs.sql` replaces `set_my_ui_prefs` with the two new keys validated (uuid strings, at most 100). **Written, not applied**: it rides solo and waits for the owner's yes (staging, production, verify, drift on the branch, then merge).
- Code: `lib/os/uiPrefs.ts`, `lib/lounge/rail.ts` (`toggledId`, `pinnedFirst`), `components/lounge/useLounge.ts`, `ChannelRail.tsx`, `channelRail.module.css`.
- Tests: unit (`rail.test.ts`, `LoungeRail.test.tsx`), persona (`tests/integration/lounge-mute-pin-prefs.test.ts`: valid lists kept, bad shapes refused, each person's own), e2e `e2e/lounge-mute-pin.spec.ts`.
- Not done: support-case screenshots (3.28 b) is its own migration `20270102002000`.
