# 2026-12-25: lane E, backlog items checked against main

Docs only. Closed because built or retired: 3.24 (owner retired it; the cap, server clock and nine-account spec exist), 3.25
(`e2e/story-interview.spec.ts`, `lib/story/interview.ts`), 3.26 (`lib/story/structures.ts`, `e2e/story-structure-apply.spec.ts`);
their two real leftovers (a beat on the scene row, branching templates) moved into 3.80. Moved to the owner (section 1): 3.47, 3.48,
3.59, 3.61, 3.67, 3.68, 3.71, plus 3.25's co-writer decision. Closed because stale: none. Everything else was read and left open
(real build work or owner-eye work remains alongside it).

Checked live afterwards (local stack, production build): `e2e/story-interview.spec.ts` and `e2e/story-structure-apply.spec.ts` pass; 3.25's
persistence line is asserted in the PR that follows (the spec now reads the database and reloads). 3.47 moved too: its phone spec
(`e2e/split-phone.spec.ts`) exists, so only the owner's use is left.

3.50 closed because built: its done-when (a persona test per role family, an invite sentence, no cross-department money or casting
by default) holds in code (`useRoleSentence`, `lib/roles/capabilities.ts`) and in eight persona files run on the local stack
2026-12-25: `capabilities`, `protected-by-capability`, `crew-craft`, `crew-invitations`, `request-capability`, `role-toolkits`,
`credits-every-craft`, `crafts` (63 tests, all pass). Its one real leftover, the fuller role-shaped Today, moved to 3.51.

3.38 closed because built: its done-when (a crew role saves its own tool's records; items 2 to 5 each hold with a test) was run on
2026-12-25 against the local stack and a production build: `production-records` and `records-by-department` persona tests (30
pass), `line-override-boneyard` and `useSettingsList` unit tests (21 pass), `e2e/crew-records.spec.ts` (3 pass). Leftovers moved:
the department map's change feed and the cast-call seeding to 3.51, the editor's left-bar redesign to the owner list.

3.36 moved to the owner (not closed): the two Community specs pass on the local stack with a production build (5 tests); two of its
leftovers were stale (the `TheCavern` component no longer exists; the phone loading state is 3.68's); what is left is a real-phone
look and the owner's call on the Lounge's island entry. 3.57's three remaining parts are recorded in its entry.
