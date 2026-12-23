# 2026-12-22: security pass (lane G), exports and CI

- **CSV export**: a cell with `;` or a tab is quoted, and one starting with a tab or CR gets the formula apostrophe, as does a formula following an embedded `;`, tab or line break (also in the audit log export).
- **Calendar feed**: a lone carriage return is escaped like any newline.
- **CI**: the `checks` job no longer gives the service-role secret to pull-request code (install scripts, tests, build); nothing there needs it.
- **Discord bridge**: a bridged message pings nobody (`allowed_mentions`), and the webhook call gives up after 10 s.

**Verified:** `vitest run lib/print lib/calendar` 30 passed and `vitest run app/api/discord` passed; the new cases failed before their fixes. CI is the full run.
