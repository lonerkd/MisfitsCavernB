# Session - 2026-12-03: pool — project brain needs-read (B0) + Jobs rate units (J2 app-side)

Two finished slices pooled into one PR under the RULES 9 push discipline: verified in full on the pooled tree before the first push, one push to open.

**Project brain B0** (`lib/brain/`): the one typed needs-read across scenes, casting, paperwork, budget, brief and guide — `needs.ts` derives what a project still needs as a pure function, `index.ts` re-exports it, `needs.test.ts` pins it (17 tests). Pure derivation only: no migration, and no consumer wired yet by design — the hub, Home and island adopt the read in the slices that follow (B1+), so this lands the contract before anything depends on it.

**Jobs J2, app-side** (step 2 of rate tells the truth): `lib/supabase/jobs.ts` carries `rate_type` through the wrapper; the posting form (`PostModal`) offers the unit — per hour, per day or flat; the board and detail page render the rate with its true unit instead of calling everything "/hr"; the board gains rate-shape filtering. The data step already landed: migration `20261203000100` merged in #887 and is applied to production and staging, so this PR is app code only — no migration here. The PostModal scrim literal became `var(--scrim-flat)`, so one entry leaves `eslint-suppressions.json` (the baseline only shrinks). Bible inventory regenerated for the new `lib/brain/` files.

Verified on the pooled tree: typecheck, lint, the full test suite and the production build (counts in the PR).
