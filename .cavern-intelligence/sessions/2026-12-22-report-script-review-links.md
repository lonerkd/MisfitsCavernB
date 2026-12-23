# Session - 2026-12-22: Report on shared scripts, review links and person pages (BACKLOG 3.14)

A signed-in outsider can now flag `/s/<token>`, `/review/<token>` and `/u/<name>`. Admins see the report in the queue and can suspend who shared it or close the link (script stops being shared; review link is revoked). Migration `20261222120000` (apply to production, then staging, then the drift check): report kinds `script` and `review`, two token resolvers that answer only outsiders, and one narrow exception in `scripts_share_guard` (an admin may turn sharing off, never on).

Verified: typecheck, lint (0 errors), full unit suite 6283 passed, 1 failed (a Windows path-separator check that fails on main too), production build, persona tests 69/69 on the local stack, browser specs report-links, reports and admin-sweep 6/6 (phone and desktop screenshots looked at). Not run against production or staging; the migration is not applied there yet.
