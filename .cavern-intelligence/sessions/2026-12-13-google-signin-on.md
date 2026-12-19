# 2026-12-13 — Sign in with Google switched on

- **What:** `google_signin` is on for previews and production. The owner set up the Google side on 2026-12-13: authorized domains (misfitscavern.com and both Supabase hosts), home, privacy and terms links, a Web client "The Cavern Sign-In" with both Supabase callbacks, and the consent screen published (In production). The client ID and secret are in Supabase Auth › Google on production and staging, with "Skip nonce checks" off.
- **Privacy:** the policy names Google sign-in (name, email address, profile picture) and the Settings connection; effective date moved to 13 December 2026.
- **Tests:** `e2e/auth-validation.spec.ts` checks Continue with Google on any build; the Discord check stays local only (Discord is off on previews).
- **Not verified:** a full sign-in on a real Google account (needs the preview or production with a person); done right after merge.
- **Left:** BACKLOG 3.73 slices 2-5. Contacts, Meet and Gmail use sensitive scopes, so Google's app verification comes before they open to everyone.
