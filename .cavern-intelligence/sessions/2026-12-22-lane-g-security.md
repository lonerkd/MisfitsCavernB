# 2026-12-22: security pass (lane G), the code fixes

An audit of the API routes, database access and client bundle. Fixed here:

- **Push**: a subscription's address must now be https on a public host, checked again on the socket, before the server posts to it (`lib/push/endpoint.ts`). web-push is given the checked, normalised address, and one the two URL parsers read differently is refused. A stack whose database is on this machine is exempt (for the e2e stand-in, BACKLOG 3.85).
- **Discord bridge**: posting needs the right to post in the channel (`can_post_channel`) and an account that is not suspended, not only sight of it; webhook fetches no longer follow redirects.
- **Rate limits**: the Google feature routes (Gmail and Meet 10 a minute, the rest 60) and place search (30 a minute), per signed-in person, per server instance.
- **`dompurify`** 3.4.17 → 3.5.2 (`npm audit --omit=dev`: 0). `package-lock.json` is shared with other branches.
- **CSP reports**: the anonymous report route stops reading at 8 KB instead of holding the whole body. Its test was `.test.ts` under `app/`, which vitest does not include, so it had never run; renamed to `.test.tsx`.

**Verified:** see the pull request's Verified line. No migration. Owner-side settings were reported to the owner directly, not written here (public repository).
