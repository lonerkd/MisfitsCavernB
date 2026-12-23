# Session - 2026-12-03: money schema — day rates, currency, tax profiles (money slices 2 + 4, data step)

The data step of money slices 2 and 4, riding solo as migrations do. Migration `20261203000200` adds: `project_crew.day_rate` and `crafts.default_day_rate` (a crew member's day rate, and the craft's default it seeds from); `projects.currency` defaulting to `'CAD'`; labour factors plus `currency`/`fx_rate` on `budget_items`, with the `kind` check widened to admit `'labour'`; and a new `tax_profiles` table seeded with Alberta GST 5% and the Alberta film & TV credit 22%. Additive only — existing rows keep their values and take the defaults (`'CAD'`, null rates); nothing is rewritten. `lib/supabase/database.types.ts` is hand-patched to match. New integration test `tests/integration/money-slices.test.ts` pins the new columns, the widened check and the seeded profiles against the persona rules.

One caveat, the same shape as the Jobs J2 migration (#887): `supabase/schema.fingerprint` was updated by hand in the generator's canonical form, because this machine has no Supabase CLI or Docker to regenerate it. CI's database job — which builds a database from the migrations and runs the drift check against that fingerprint — is the proof, exactly as it was for #887.

Not verified locally: the integration test itself — it runs in CI's database job; there is no local Supabase stack on this machine.

Next: after this merges, apply the migration to production, then staging. The app side (commit `78b9622e` on `claude/money-slices-2-4` — the wrappers, the rate/currency/tax UI) follows in a later pool once the migration is merged AND applied to both projects.
