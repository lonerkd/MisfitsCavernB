# Session - 2026-11-28: the old home addresses redirect in one step (#731)

`/community`, `/today` and `/hub` redirect with `redirect()` in their pages, but the app streams (`app/loading.tsx`), so the browser got the old page and then made a **second full page load** to `/`. Members opening an admin screen were bounced twice (proxy to `/community`, then on to `/`). In the nightly that second load interrupted whatever the spec did next (`admin-sweep`, `island-projects-keys`, the island size test), and people paid for it with a double load.

`proxy.ts` now answers these with a real redirect after the same sign-in check (signed out still goes to `/auth`), keeps the query (the phone's share sheet), sends `/hub` to `/#updates`, sends non-admins straight to `/`, and carries any session cookie the auth check refreshed onto the redirect. Who may see what is unchanged.

**Verified:** `lib/proxy-redirects.test.ts` (6: one step each, query kept, hub posts untouched, the signed-out gate, member and admin on an admin screen, the cookie carried), typecheck, lint; against a local stack and a production build `admin-sweep`, `island-projects-keys`, `community-page` and the island size test pass. Still failing, unchanged by this: `island`'s resting-state test and `home-routing`'s phone test.
