# 2026-12-22: security pass (lane G), exports and CI

- **CSV export**: a cell with `;` or a tab is quoted, and one starting with a tab or CR gets the formula apostrophe.
- **Calendar feed**: a lone carriage return is escaped like any newline.
- **CI**: the `checks` job no longer gives the service-role secret to pull-request code (install scripts, tests, build); nothing there needs it.

**Verified:** `vitest run lib/print lib/calendar` 30 passed; the two new cases failed before the fix. CI is the full run.
