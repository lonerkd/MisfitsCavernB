# 2026-12-07 — Locked page numbers follow the lock on any device

`exportScriptAsPdf` read the locked revision only from the browser cache. The locked revisions already live in `script_revisions`, so it now reads those first (`fetchRevisionsDB`) and uses the cache only when the database has none or is unreachable; `referenceSnapshot` picks the newest. No migration.

Verified: typecheck, `lib/scriptos` tests (new `referenceSnapshot` case). Not verified: a lock made on one device printed on another.
