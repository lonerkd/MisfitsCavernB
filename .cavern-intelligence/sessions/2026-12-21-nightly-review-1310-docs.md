# 2026-12-21: nightly review #1310, the cheap findings

- **Fixed:** the STATE handoff (item 00) was written for `4eb35a4` and said creative core C was "not on main"; it is (#1275). It now names `781bc97`, the green full tier, the migrations through `20261220140000`, and the Studio blocks. The definer allowlist (`database-and-security.md` §2.D) now lists `internal.log_catalogue_change()` (a trigger function; revoked from PUBLIC, anon and authenticated).
- **Checked and not a defect:** the review said `internal.item_versions_keep_draft` and `internal.is_shared_media_object` lack a REVOKE. Both are revoked from PUBLIC, anon and authenticated in their own files (`20261205000200`, `20260926010000`).
- **Stale in the review:** the P1s about red scheduled e2e (green on `8a850ce`) and about drift on the catalogue feed (applied and re-keyed; the drift check itself cannot run without the owner's secret).
- **Left:** the nightly review's own Claude step failure on Dec 19 (#1207's thread); the two migrations missing from the history table (STATE item 2); the draft #1216.
