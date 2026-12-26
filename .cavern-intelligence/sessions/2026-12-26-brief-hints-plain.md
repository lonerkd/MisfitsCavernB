# 2026-12-26: three brief question hints without dashes (BACKLOG 3.89)

Lane D's copy pass found three hints in `brief_questions` (seeded by `20260928020000_project_brief.sql`) still holding
em dashes, which the copy rules take out. Hints are data, so the fix is a migration.

- `20261227030000_brief_hints_plain.sql`: updates `audience`, `budget_tier` and `needs`, each only where the row still
  holds the seeded text (admins can edit hints at `/admin/brief-questions`, and an edited hint is left alone). Drops
  and deletes nothing.
- `lib/brief/formats.test.ts`: its fixture copies of two of the hints follow.

**Verified:** production and staging both held the seeded text before the apply; after it, both show the new hints
(checked by query). The unit suite passes.
