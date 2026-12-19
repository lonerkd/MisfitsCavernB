# 2026-12-19 — The three legacy public storage buckets are dropped

**Why:** the security review of 2026-12-19 (`sessions/2026-12-19-security-headers-probes.md`) found three public buckets
from the baseline, `assets`, `studio-assets` and `sfx-library`, that nothing in the app reads and that take no uploads
(their policies were dropped long ago). Empty, but still public addresses a scanner can list or probe. The owner approved
removing them the same day.

**What:** `supabase/migrations/20261219160500_drop_legacy_public_buckets.sql` deletes the three, only where a bucket holds
no object, with `storage.allow_delete_query` set for the transaction (Storage's `protect_buckets_delete` trigger refuses a
plain delete). The three `bucket` lines leave `supabase/schema.fingerprint`; `database-and-security.md` says they are gone;
`tests/integration/privacy.test.ts` now checks that the buckets do not exist as well as that they take no uploads.

**Checked on production before the PR:** all three held 0 objects; the delete run inside a block that raised at the end
(so it rolled back) removed exactly 3 rows. Applied to production and staging after merge, then the drift check.
