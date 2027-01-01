# 2027-01-01: labour lines derive their amount in the database (deep review #1911 P2)

`kind = 'labour'` budget lines carried `lab_days`/`lab_rate`, but only the app wrote `amount = round(lab_days * lab_rate, 2)`; any other write could store a disagreeing amount. `internal.budget_items_derive()` already derived a per diem's amount (`pd_days * pd_rate * pd_people`) on every write; this adds the labour branch (`round(lab_days * lab_rate, 2)`), body only, so the database owns the amount for both kinds.

Migration: `20270101080000_budget_labour_amount.sql` (function signature, grants and `search_path` unchanged; `supabase/schema.fingerprint` regenerated for the one changed function body). Persona test in `tests/integration/money-slices.test.ts`: Sam inserts a labour line with a wrong amount (999) and the stored amount is 1500, then an update changing only `lab_days` to 7 stores 1750; the missing-factors and outsider refusals are unchanged.

**Applied (R-M, 2027-01-01):** staging first, then production, each by `supabase db query --linked --project-ref <ref> --file supabase/migrations/20270101080000_budget_labour_amount.sql` and `supabase migration repair --linked --project-ref <ref> --status applied 20270101080000`. Both verified by query: `internal.budget_items_derive()` contains the labour branch (`position('labour' in pg_get_functiondef(...)) > 0`) and the history row is present (1). Production has 0 `kind = 'labour'` rows, so no backfill was needed.

Verified: `npm run db:drift -- --update` after `supabase db reset --local` (one line changed), and `npm run test:integration -- tests/integration/money-slices.test.ts` (6 passed). Production drift on the branch is run before merge.
