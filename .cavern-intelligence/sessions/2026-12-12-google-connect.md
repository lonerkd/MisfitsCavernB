# 2026-12-12 — Google inside the Cavern, slice 1: connect an account (3.73)

Owner Dec 12: Google inside the suite (Maps, Contacts, Meet, Gmail), not Workspace on the domain. Plan:
`plans/2026-12-12-google-in-the-cavern.md`.

## Shipped
- Migration `20261212000300_google_accounts.sql`: `google_accounts` (owner reads; no client writes) and
  `google_tokens` (no policies, service role only). Persona test `google-accounts.test.ts`.
- `lib/google/`: scopes per feature (least permission, incremental), token sealing (AES-256-GCM), signed sign-in
  state, PKCE, Google's OAuth endpoints, server helpers (`accessFor` refreshes and drops a revoked grant).
- `app/api/google/{status,connect,callback,disconnect}`; Settings › Google behind the `google` flag (admins only in
  production). Off with a plain message until the owner's Google project and Vercel variables exist.
- Unit tests `lib/google/google.test.ts` (caught `isGoogleFeature('toString')` passing `in`; fixed); component test `GoogleAccount.test.tsx` (not set up, connect, one feature at a time, disconnect after a confirm, the outcome toast); e2e `google-settings.spec.ts` (the section and routes on a stack with no Google project).

## Page size
The flag's entry tipped webpack into splitting the shared chunk that `/projects` and `/projects/[id]` load (+0.3 kB, over budget), so the flag notes are shorter and Settings loads the Google section lazily (`GoogleSection`, flag check inside). Measured locally against main: `/projects` 397.6 (main 397.6), `/projects/[id]` 527.7 (main 527.6).

## Not verified
- The database job is the first real run of the migration, fingerprint and generated types (the local stack's images
  could not be pulled in this container); the fingerprint and type lines are hand-written in the generator's format.
- No real Google sign-in: there is no OAuth client yet. Settings › Google was not looked at in a browser.

## Next
Slices 2–5 in the plan, one PR each; Places first (needs only the server key).
