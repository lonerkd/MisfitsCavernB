# 2026-12-21: 3.81's "read a week of CSP reports" cannot be done from Vercel's logs

Asked the Vercel log reader for `csp_report` lines (project `misfits-cavern-b`): none in the last hour, and Hobby keeps runtime logs only one hour, so a week of reports is never readable there. The backlog item now says what is needed instead (keep the reports: a table, which is a migration the owner applies, or a log drain, an owner-side Vercel setting).

**Ledger:** slice = 3.81 stage-one read · docs only (backlog corrected) · next: another no-owner slice.
Verified: the log query above (read-only); `npm run sync-intel`. Docs only.
