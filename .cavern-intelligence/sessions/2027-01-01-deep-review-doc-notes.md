# 2027-01-01: deep-review documentation notes (branch_base, brief log, per-instance limits)

Three P3 documentation gaps from deep review #1911, no behaviour change:

- `database-and-security.md` (Branches): `branch_base` is free text that any script updater can set; a wrong base only corrupts that branch's own merge.
- `database-and-security.md` §2.D: `brief_question_edit_log()` skips edits with no signed-in person (`auth.uid()` null — a migration or the service role).
- `app/api/references/videos/route.ts` and `app/api/places/nearest/route.ts`: say the rate limit (and the nearest-help cache) are in-memory per instance, so the effective cap is per instance, not global. The CSP report route is owned by the CSP counts lane (#1924) and was not touched.

Verified: targeted eslint on the two route files; docs-only otherwise.
