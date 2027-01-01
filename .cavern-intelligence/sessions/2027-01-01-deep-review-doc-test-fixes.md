# 2027-01-01: deep review doc and test accuracy fixes

Small corrections from deep review #1911 while the full e2e run was going:

- `database-and-security.md` definer-trigger note: `internal.log_catalogue_change()` (`20261220120000`) writes an `audit_logs` row (action `catalogue_change`, table as resource_type, `{op, changed}` details), not a `catalogue_changes` row, and covers crafts, project_formats, channel_presets and path_rules (not brief questions); a change with no signed-in person (migration/service role) is skipped.
- `tests/integration/call-sheets.test.ts`: reminder title expected date built from fixed UTC weekday/month arrays instead of a locale-dependent `toLocaleDateString` chain with a no-op `replace`.
- `tests/integration/projects-over-budget.test.ts`: header no longer claims Jordan coverage that does not exist (helper type narrowed to `'sam' | 'riley'`, the callers actually used); rule comment kept.
- `app/(suite)/hub/page.tsx` comment: `/hub/help` now redirects to `/help` (it no longer "keeps" `/hub/help`).

Verified: `npx vitest run -c vitest.integration.config.ts tests/integration/call-sheets.test.ts tests/integration/projects-over-budget.test.ts` (11 passed: 7 + 4); `npm run typecheck`; `npx eslint` on the changed ts/tsx (exit 0). `No e2e update needed: docs, comments and test-only changes; no app surface changed.`
