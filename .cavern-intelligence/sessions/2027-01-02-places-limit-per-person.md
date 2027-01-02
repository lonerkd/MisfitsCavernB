# 2027-01-02 — The place lookups count per person (3.88, the same fix as the link lookup)

`GET /api/places/about` (30 a minute) and `GET /api/places/nearest` (10 a minute) already turn a signed-out caller away with 401, but counted by IP address: two people in one office shared a limit, and one person changing address got a fresh one. They now count against the signed-in person's id, as `/api/links` does since #2060. No added auth call: both routes already read the session.

**Left alone, on purpose.** The six `/api/references/*` routes are also keyed by IP but never read the session themselves (the proxy gates them); keying by person would add an `auth.getUser()` to each call, on search-as-you-type paths, against the 3.76 cleanup of repeated `/auth/v1/user` calls. `google/connect`'s IP limit is a deliberate guard before sign-in. `music/search` is not behind the proxy's signed-in list. `csp-report` is public by design.

**Verified:** `lib/places/routes-limit.test.ts` (6 tests: per person on one address, one person changing address, signed-out 401, for both routes; 4 of them fail on the old keying), typecheck, lint, `lib/places` unit tests (30). The change has no screen.
