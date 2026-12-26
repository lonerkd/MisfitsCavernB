# 2026-12-26: cast calls follow the general call, with an earlier call per person (BACKLOG 3.51 owner decision)

Owner decision (Peter, 2026-12-26): "3.51 call sheet: general call default, individual earlier-call override". The default was
built in #1665 (seeding a sheet starts each speaking cast member on the general call). What was missing: when the general call
moved, the cast calls seeded on it stayed at the old time. Now `followGeneralCall` (`lib/studio/call-sheet.ts`) picks the cast
calls still on the old general call, and the Call sheets panel moves them with it when the general call is changed, with one toast
("2 cast calls moved with the general call"). A call set earlier for one person stays theirs; crew calls are never moved.
`callAgainstGeneral` reads a cast call as on the general call, earlier or later, for the panel to show later. The owner-list item
"Cast calls on a seeded call sheet" is removed: the rule is decided and built.

**Verified:** `lib/studio/call-sheet.test.ts` and the production view tests (262 pass), `npm run typecheck`, `eslint` on the
changed files, the full `npm run test` in the pre-push hook. Not verified: the panel on a real account (the local stack cannot
start in this container), so moving the general call on a seeded sheet and seeing the cast calls follow is yours to try.
