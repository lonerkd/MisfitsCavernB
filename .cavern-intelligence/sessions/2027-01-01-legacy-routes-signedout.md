# 2027-01-01: legacy world/pitch redirects get signed-out coverage (deep review #1911 P3)

`lib/proxy-redirects.test.ts` now covers the signed-out `/projects/:id/world` and `/projects/:id/pitch` addresses (they land on `/auth` with the full deep link in the redirect parameter, like `/studio` and `/soundtrack`), and signed-in pitch coverage beside world. `lib/os/legacy-routes.ts` had the world and pitch decode blocks duplicated; they now share one project-page match (`decodeURIComponent` with the raw segment kept on a malformed escape), with a unit test for an encoded id and a malformed one. Behaviour is otherwise unchanged.

Verified: `npm run test -- lib/os/legacy-routes.test.ts lib/proxy-redirects.test.ts` (20 passed).
