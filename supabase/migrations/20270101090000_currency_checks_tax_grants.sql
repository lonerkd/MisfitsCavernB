-- Money hardening (deep review #1911 P3): currency codes are upper-case ISO letters, and anon cannot write tax profiles.
-- `projects.currency` already required three characters; tighten it to ^[A-Z]{3}$. `budget_items.currency` (nullable: a line
-- in the project's currency) gets the same shape when present. Verified 2027-01-01 on staging and production before adding:
-- projects are all 'CAD', budget_items currency is all NULL, so both checks pass on existing rows.
-- tax_profiles carried anon INSERT/UPDATE/DELETE/TRUNCATE grants (RLS already refused anon via its authenticated-only
-- policies, but the grants should match): revoke the write grants from anon; reads stay governed by the view policy.

ALTER TABLE public.projects DROP CONSTRAINT projects_currency_check;
ALTER TABLE public.projects ADD CONSTRAINT projects_currency_check CHECK (currency ~ '^[A-Z]{3}$');

ALTER TABLE public.budget_items ADD CONSTRAINT budget_items_currency_check CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$');

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.tax_profiles FROM anon;
