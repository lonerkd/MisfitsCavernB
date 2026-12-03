-- Jobs J2, step 1 (rate tells the truth): a posting's rate gains its unit —
-- per hour, per day or flat. jobs.rate_type has only ever allowed 'hourly'
-- and 'fixed', so a day rate could not be posted, stored or shown truthfully.
-- This widens the check and nothing else: existing rows keep the value they
-- were posted with, and the app learns to offer and render the unit in the
-- slice that follows.

ALTER TABLE public.jobs DROP CONSTRAINT jobs_rate_type_check;
ALTER TABLE public.jobs ADD CONSTRAINT jobs_rate_type_check CHECK (rate_type IN ('hourly', 'daily', 'fixed'));
