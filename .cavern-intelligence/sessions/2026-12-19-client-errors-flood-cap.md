# 2026-12-19 — The error log can no longer be filled by a script

**Why:** the security review of 2026-12-19 (`2026-12-19-security-headers-probes.md`). `report_client_error` is callable with
no sign-in, on purpose (a crash on the front door must reach Admin › Errors), and its only limits were per caller: 20 a
minute for a person, 60 a minute for everyone signed out together. Rows are up to about 10 kB and kept 30 days, so a
script could add about 800 MB a day and fill the free plan's 500 MB database. The function's name and arguments are in
the public repo.

**What changed:** migration `20261219090000_client_errors_flood_cap.sql` (same signature, grants and redaction):
10 a minute signed out; whoever sends them, at most 2,000 rows a day and 10,000 kept in all, which caps the table near
100 MB at worst. Fingerprint line updated; `database-and-security.md` §1 and the definer table say the new limits.

**Owner / coordinator:** apply the file to production then staging after merge, then dispatch `production-drift.yml`.

**Verified:** the new fingerprint hash was computed the way `supabase/fingerprint.sql` does it; the same computation on
the old file gives exactly production's current hash. The persona test (`tests/integration/client-errors.test.ts`: the
signed-out cap, the daily cap, the total cap) runs in CI's `database` job against a fresh local stack (this container
cannot pull the Supabase images).
