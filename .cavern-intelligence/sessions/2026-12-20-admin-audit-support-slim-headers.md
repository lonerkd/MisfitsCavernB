# 2026-12-20 — Admin A1/A2, Production P1, Portfolio cover on the public page (3.58)

Parallel session for Production / Sound / Jobs / Game / Admin / Portfolio. Read the specs against the code first: **Jobs J2 (rate filter), J3 and J4, Sound S2–S4, Game G1–G4, Admin A0, Portfolio D1 are already built** (the backlog bullets were stale; J3/J4 anatomy and kit use are in `app/(suite)/jobs/page.tsx` and `JobCards.tsx`).

**Built**
- **A1:** the audit page's search used to filter the 50 rows already loaded. It now runs in the database over the whole log (`searchAuditLogsPage`), with saved filters (Logins, Admin actions, Suspensions). The export reuses the same action lists.
- **A2:** `SupportMemberContext` beside a support thread (account, joined, last five browser errors).
- **P1:** the shared tool header's phone form (≤640px).
- **D1 leftover:** `/u/<handle>` pieces with no cover get the typographic cover.

**Found by the browser run:** the first context panel asked for `profiles.suspended_at/_reason`, which `authenticated` cannot select (the panel read "Could not load"). Dropped; suspension state needs an admin RPC (left in 3.58 A2).

**Not built (needs more than this slice):** A3 (owner decision), A4's change feed (catalogue edits are direct table writes with no audit row: needs triggers, a solo migration), P2–P4, Jobs/Sound/Game none open beyond "a look in a browser" for G4.

Verified: `tsc`, `eslint`, full unit suite (one census test, `apple-scale`, caught a `height: 1px` in my CSS; fixed), `npm run build`, `e2e/admin-audit-search-support-context.spec.ts` and `admin-support-analytics.spec.ts` against a local stack (4 passed), screenshots of /admin/audit-logs and /admin/support looked at. Not looked at on a real phone: the slim header (CSS only).
