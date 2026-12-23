-- Money slices 2 and 4 (wishlist 4.6): rates x days, currencies and tax.
--
-- SLICE 2 — RATES x DAYS. A person's day rate lives on their crew row (`project_crew.day_rate`); the crafts catalogue carries the
-- fallback (`crafts.default_day_rate`) used when a person has no rate of their own. Neither is preset: both start NULL, and a person
-- with neither is UNRATED — the app shows their days but never prices them at a silent zero.
--
-- Labour becomes a budget line kind, in the per-diem pattern (20261122000500): a `kind = 'labour'` line carries its factors
-- (`lab_days`, `lab_rate`, and `lab_person`, the name the line is for) and the app writes `amount = round(lab_days * lab_rate, 2)`
-- from the same pure computation the screen previews (lib/studio/labour.ts). Unlike a per diem, the amount is NOT derived by a
-- trigger here: the factors change with the schedule (the day out of days), and the line is rewritten by the labour sync, never
-- edited factor-by-factor, so there is no stale-derived-amount window a trigger would be needed to close. Fringes apply to a
-- labour line like any other (payroll fringe on labour is the normal case), and the existing derive trigger keeps `fringe_amount`.
-- The per-diem CHECK is reworded (`kind <> 'per_diem'`) so labour lines, which carry no pd_ factors, pass it.
--
-- SLICE 4 — CURRENCIES. `projects.currency` is the project's own currency (ISO 4217, 'CAD' until set — every amount in the
-- system today is a plain dollar of the project's, and the brand is Albertan). A line written in another currency carries its
-- `currency` and the `fx_rate` stored when it was written (units of project currency per 1 unit of the line's currency); totals
-- convert the plan at that stored rate (lib/studio/money.ts), never at a live rate, so a budget does not move under its owner.
-- Spend (expenses) stays in the project currency: only the plan converts. The database-kept totals (the over-budget alert and
-- the approval stamp) still sum base + fringe unconverted — they are plain-dollar readers until a later slice teaches them fx.
--
-- TAX. `tax_profiles` is a global catalogue in the budget_templates pattern (anyone signed in reads; only an admin writes):
-- jurisdiction profiles a project adopts instead of typing rates from memory. A 'tax' profile (percent ON spend, basis
-- 'all_lines') is adopted as one of the project's own fringes, so the whole fringe engine carries it. A 'credit' profile
-- (percent BACK on eligible spend, basis 'labour' — the Alberta credit is on Alberta labour) is computed by the app on the
-- labour lines and written as a negative budget line. Seeded: GST at 5% (Alberta has no provincial sales tax) and the Alberta
-- film and television tax credit at its 22% base rate on labour. Rates are data: an admin corrects them in the table.

ALTER TABLE public.project_crew
  ADD COLUMN IF NOT EXISTS day_rate numeric(12, 2);
ALTER TABLE public.project_crew
  ADD CONSTRAINT project_crew_day_rate_check CHECK (day_rate IS NULL OR day_rate >= 0);

ALTER TABLE public.crafts
  ADD COLUMN IF NOT EXISTS default_day_rate numeric(12, 2);
ALTER TABLE public.crafts
  ADD CONSTRAINT crafts_default_day_rate_check CHECK (default_day_rate IS NULL OR default_day_rate >= 0);

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'CAD';
ALTER TABLE public.projects
  ADD CONSTRAINT projects_currency_check CHECK (char_length(currency) = 3);

ALTER TABLE public.budget_items
  ADD COLUMN IF NOT EXISTS lab_days numeric(8, 2),
  ADD COLUMN IF NOT EXISTS lab_rate numeric(12, 2),
  ADD COLUMN IF NOT EXISTS lab_person text,
  ADD COLUMN IF NOT EXISTS currency text,
  ADD COLUMN IF NOT EXISTS fx_rate numeric(12, 6);

ALTER TABLE public.budget_items DROP CONSTRAINT budget_items_kind_check;
ALTER TABLE public.budget_items
  ADD CONSTRAINT budget_items_kind_check CHECK (kind IN ('line', 'per_diem', 'labour'));

ALTER TABLE public.budget_items DROP CONSTRAINT budget_items_per_diem_check;
ALTER TABLE public.budget_items
  ADD CONSTRAINT budget_items_per_diem_check CHECK (
    kind <> 'per_diem' OR (pd_days IS NOT NULL AND pd_rate IS NOT NULL AND pd_people IS NOT NULL AND pd_days >= 0 AND pd_rate >= 0 AND pd_people >= 0)
  );
ALTER TABLE public.budget_items
  ADD CONSTRAINT budget_items_labour_check CHECK (
    kind <> 'labour' OR (lab_days IS NOT NULL AND lab_rate IS NOT NULL AND lab_days >= 0 AND lab_rate >= 0)
  );
ALTER TABLE public.budget_items
  ADD CONSTRAINT budget_items_fx_check CHECK (fx_rate IS NULL OR fx_rate > 0);

CREATE TABLE public.tax_profiles (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  name text NOT NULL,
  jurisdiction text NOT NULL,
  kind text NOT NULL,
  basis text NOT NULL,
  percent numeric(7, 3) NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT tax_profiles_pkey PRIMARY KEY (id),
  CONSTRAINT tax_profiles_name_key UNIQUE (name),
  CONSTRAINT tax_profiles_name_len CHECK (char_length(btrim(name)) >= 1 AND char_length(btrim(name)) <= 60),
  CONSTRAINT tax_profiles_kind_check CHECK (kind IN ('tax', 'credit')),
  CONSTRAINT tax_profiles_basis_check CHECK (basis IN ('all_lines', 'labour')),
  CONSTRAINT tax_profiles_percent_check CHECK (percent >= 0 AND percent <= 100)
);

ALTER TABLE public.tax_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tax profiles view" ON public.tax_profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "tax profiles admin add" ON public.tax_profiles FOR INSERT TO authenticated WITH CHECK (internal.caller_is_admin());
CREATE POLICY "tax profiles admin change" ON public.tax_profiles FOR UPDATE TO authenticated USING (internal.caller_is_admin()) WITH CHECK (internal.caller_is_admin());
CREATE POLICY "tax profiles admin remove" ON public.tax_profiles FOR DELETE TO authenticated USING (internal.caller_is_admin());

INSERT INTO public.tax_profiles (name, jurisdiction, kind, basis, percent) VALUES
  ('GST (Alberta)', 'CA-AB', 'tax', 'all_lines', 5),
  ('Alberta film & TV tax credit', 'CA-AB', 'credit', 'labour', 22)
ON CONFLICT (name) DO NOTHING;
