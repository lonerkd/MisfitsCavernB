# 2026-12-20 — Admin A3: the Health screen, as far as the database can go

`/admin/health` (a tab after Analytics): database size, file storage and the account count as meters against the Supabase free-plan limits (`lib/admin/plan-limits.ts`: 500 MB, 1 GB, 50,000), the eight largest tables, and a note that names what is not shown. Data comes from `public.admin_platform_usage()` (migration `20261220140000`, SECURITY DEFINER, `caller_is_admin()` first, read-only; in the definer table of `database-and-security.md`).

**Owner decision still open:** egress and Realtime are metered outside the database. Reading them needs a Supabase management token held server-side (a server-only env var and a route that calls the management API). Whether admin holds that token in the product, or the dashboard's Usage page stays the place, is Peter's call; nothing here is blocked on it and the page tells the reader so.

Verified: `db:reset`; persona test `admin-platform-usage` (admin reads, Sam and Jordan refused) passed; unit tests for the gauge and formatting, the page (over and close levels, the not-shown note) and the shell's tab list; tsc, eslint clean; production build; `e2e/admin-health.spec.ts` passed on the local stack and the screenshot was looked at (meters, tables, note render in the dark theme).
