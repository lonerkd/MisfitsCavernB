# 2026-12-25: the quality systems, upgraded in place (BACKLOG 3.89)

The owner's doctrine (soil and toolbox; the person's seed; the AI suggests and never swallows; pleasure is a judgment, not a metric) had no home, and nothing checked how the suite *feels*. Audit of what exists, then one upgrade per place, no new document.

**Existing, kept as the source:** `design-tokens.md` "Enforcement" (lint, census), `tools-and-access.md` CI table (axe and theme specs, `mobile-audit.yml`, `keyboard-audit.spec.ts`), `bible/screens` (demo-world shots), `RULES.md` 2 (the `Verified:` gate).

**Upgraded:** `design-language.md` gained "How we look at it" (doctrine paragraph; one table of seven systems with owner, cadence and output; copy rules; the meaning of "looked at"; the S1 to S4 severity scale and batching). `RULES.md` 2, `bible/11-rules.md` and `design-tokens.md` each gained one line pointing to it. `AGENTS.md` regenerated.

**Added (missing):** visual sweep grid, copy audit, primitive state matrix, pleasure pass, all specified in the table and in BACKLOG 3.89; 3.89 is also the flaw ledger. The first batch is filed there: the skip link showing on the phone's Share view (S2, not reproduced here), the breadcrumb baseline on a long title (S3), the Guide cards' em dashes (S3). The recurring nightly sweep is written as a prompt for the nightly-review lane, not a workflow (RULES 9).

**Flagged for the owner:** the "no em dashes in what a person reads" copy rule is new and about 100 existing strings break it; it is applied as strings are touched, with a census key only after the Guide cards are clean. Say if it should be a different rule.

**Verified:** docs only; `node scripts/sync-intel.js --check` passes; every file and heading referenced exists; no heading is duplicated in `design-language.md`. Nothing run in a browser (no product change).
