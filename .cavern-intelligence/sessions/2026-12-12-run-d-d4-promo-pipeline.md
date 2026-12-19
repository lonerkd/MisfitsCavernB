# Run D D4 — Promo asset pipeline (3.71) — 2026-12-12

- Promos tool phase Delivery → Development: planning promotion is
  development work; the lock no longer teaches "promote later".
- Campaigns collect start/end dates (add form + per-campaign date fields;
  columns already existed). Signals fold in campaigns_live / campaigns_dated;
  Assets track evidence names live/dated counts.
- Promos shows the asset checklist off the finishing path (trailer, key art,
  stills, press kit, social cut: done / waiting / not on this format's path).
- Share shows press kit / screener once done ("Ready to send").

Verified: lifecycle/progress/phase-needs vitest, typecheck, eslint, build,
sync-intel + bible (PR Verified line). Left: owner feel-check (Promos open on
a Spark project, asset checklist, dates on phone); D5 selling next.
