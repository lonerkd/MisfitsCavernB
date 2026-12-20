# 2026-12-20 — Admin A2: the member's projects and suspension state beside a support thread

`public.admin_member_overview(p_user)` (migration `20261220130000`): SECURITY DEFINER, `internal.caller_is_admin()` first, read-only, returns `suspended_at`, `suspended_reason` (both revoked from `authenticated`, so an RPC is the only door) and the projects the member owns or is confirmed crew on. Execute revoked from PUBLIC/anon, granted to `authenticated`, `service_role`; listed in `database-and-security.md`'s definer table. `SupportMemberContext` shows a "Suspended <date> · reason" line and a Projects list linking to each project.

Verified: `db:reset` applies every file; fingerprint and types regenerated; persona test `tests/integration/admin-member-overview.test.ts` (an admin gets the owner's project and no suspension; a non-admin and an unknown user are refused): 2 passed; component test `SupportMemberContext.test.tsx`; tsc, eslint clean.
