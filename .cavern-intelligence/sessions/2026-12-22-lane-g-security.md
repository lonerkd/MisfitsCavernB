# 2026-12-22: security pass (lane G), the code fixes

An audit of the API routes, database access and client bundle. Fixed here:

- **Push**: a subscription's address must now be https on a public host, checked again on the socket, before the server posts to it (`lib/push/endpoint.ts`). A stack whose database is on this machine is exempt, so the e2e stand-in push service still works.
- **Discord bridge**: posting needs the right to post in the channel (`can_post_channel`), not only to see it; webhook fetches no longer follow redirects.
- **Rate limits**: the Google feature routes (Gmail and Meet 10 a minute, the rest 60) and place search (30 a minute), per signed-in person, per server instance.
- **`dompurify`** 3.4.17 → 3.5.2 (`npm audit --omit=dev`: 0). `package-lock.json` is shared with other branches.

**Verified:** see the pull request's Verified line. No migration. Owner-side settings were reported to the owner directly, not written here (public repository).
