# 2026-12-12 — Sign in with Google (3.73)

**What:** a Continue with Google button on `/auth` through Supabase Auth's Google provider, behind a new flag
`google_signin` (on locally only, until the owner adds the Google client to Supabase). One provider starter,
`lib/auth/oauth.ts`, now serves Discord and Google (Google always shows the account chooser). The mark is a static
SVG in `public/brand/` so its brand colours stay out of the theme census. A Google account's first profile takes
its name and picture (already handled by `buildProfileFields`; now tested).

**Owner's Google project checked (look only):** fit to use; one unrestricted Maps key ("API key 2"). Steps in
`plans/2026-12-12-google-in-the-cavern.md` › Sign in with Google.

**Verified:** typecheck; lint on the changed files; `lib/auth/oauth.test.ts` (4) and `profiles.test.ts`;
`/auth` served by `next dev` renders "Continue with Google" with the mark and the Discord button below it, and
`/brand/google-g.svg` serves as an SVG. **Not verified:** a real Google sign-in (needs the owner's client in
Supabase Auth).

## Also fixed
- `safeRedirectTarget` (`lib/auth/redirect.ts`) let `/\evil.example` and `/<tab>/evil.example` through: a browser reads a backslash as a slash and drops tabs and newlines, so the sign-in page could send someone off the site after signing in. It now refuses backslashes and control characters and checks the origin with the URL parser (tests in `redirect.test.ts`).
