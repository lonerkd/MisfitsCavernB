# 2026-12-24: two follow-ups read, neither needs a migration

The owner asked for both follow-ups from the fingerprint-grants PR to be prepared. Reading them first showed that neither premise holds, so no migration was written.

- **Grants "to align":** the snapshot has no table where `anon` and `authenticated` differ. `call_sheet_acks` (`20260928060000`), `script_stash` (`20261205000300`) and `set_log` (`20260927100000`) each revoke writes from both roles on purpose; `profiles` has no `anon` SELECT on purpose. Nothing to fix. What is left is a policy call (revoking the default `anon` write privileges on about 80 tables), recorded in BACKLOG 3.65 for the owner.
- **`scripts` and `deliverables` in the realtime publication:** `20261213235000` dropped them because the `scripts` row is saved every few seconds while someone writes, and `lib/studio/realtime-publication.test.ts` requires the publication to match the listeners. Publishing `scripts` would add a decode and a subscriber check per save, on a plan already over its Realtime allowance, to save one re-read the facts already do on focus. Left unpublished; the docs now say why.
- Docs only: `backlog-detail.md` (3.65), `database-and-security.md` §2.E.

Verified: `npm run sync-intel` and `npm run bible` run; no code changed. Not verified: production's grants (the drift workflow has not been dispatched with the new lines).
