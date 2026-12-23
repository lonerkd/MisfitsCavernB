# 2026-12-04 — Admin home: the day's queues first (overhaul A0)

The admin home opened with platform totals and a link farm, when the
admin's actual day is queues. It now opens with WAITING ON YOU: five
whole-card doors counted from the same reads the queue screens
themselves use — open reports (with the oldest one's age), support
cases that need an answer, client errors from the last 24 hours, hub
drafts (unpublished or scheduled), and sign-ups from the last 7 days.
Totals moved below under PLATFORM TOTALS; quick actions unchanged.

- lib/supabase/admin-queues.ts: summarizeQueues is pure (tested);
  getAdminQueues loads each source independently — a failed source
  nulls only its own card, which shows a dash, never a confident zero.
- Sign-ups ride admin_list_users (admin-gated, exact) rather than an
  RLS-limited profiles count.
- No migration, no new tables.
