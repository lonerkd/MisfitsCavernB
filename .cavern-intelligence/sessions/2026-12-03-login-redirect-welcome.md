# Session — 2026-12-03: the sign-in redirect, finished — the destination survives the whole trip

Owner report (production, second time): the login page's redirect is "still
kinda broken". #768 fixed the stranded-on-/auth bug (boot's stale-session
check demoting a fresh sign-in) and the owner verified that fix; what he kept
hitting is the destination itself being dropped on the way through. Two
places dropped it:

1. **The server gate saved only the pathname.** `proxy.ts` sent a signed-out
   visitor to `/auth?redirect=<pathname>` — the query never made it. The
   suite's deep links live in the query (`/studio?tab=production&view=cast`
   is the brain's own place format), so a cold arrival — a shared link, a
   refresh while signed out — signed in and landed on the right page's
   default view instead of where they were headed. The in-app gate
   (`useOSGate`) already saved pathname + search; the proxy now saves the
   same whole address, in both of its gate branches (signed-out, and the
   missing-env fallback).
2. **The Discord hop dropped the destination entirely.** The sign-in page
   sent Discord users to a bare `/auth/callback`, and the callback landed
   every one of them on `/` (first sign-ins on `/welcome`) no matter what
   the gate had saved. The destination now rides through the provider hop
   in a short-lived first-party cookie (`mc-auth-next`, ten minutes): the
   sign-in page sets it, the callback recalls it once, validates it and
   clears it. The provider redirect address itself stays byte-identical to
   the bare `/auth/callback` that has always worked — whether Supabase's
   redirect allowlist tolerates extra query parameters on it is an auth
   setting only the owner can see, so the fix does not depend on it.
   (Discord sign-in is on in production — `discord_signin_preview` — so
   this was a live path, not a preview-only one.)

The validation the auth page always did inline (same-origin absolute path,
never protocol-relative, never back into /auth) now lives in one place,
`lib/auth/redirect.ts` — `safeRedirectTarget`, used by the auth page and the
callback, plus the cookie helpers (`authNextCookie`, `recalledAuthTarget`,
`clearAuthNextCookie`). Email/password sign-in mechanics are untouched: same
target rule, same landing logic, now reading from the shared helper.

Also in this PR, the owner's copy call (Dec 3, 2026): sign-up's big heading
just says **WELCOME** — the CAVERN second line is gone. `authHeading` now
returns the heading's lines (one or two) and the page renders the accent
second line only when there is one. Sign-in still reads WELCOME BACK, reset
still reads RESET PASSWORD, and the small "Join the cavern." line under the
sign-up heading stays exactly as it was.

Tests: `lib/auth/redirect.test.ts` (the target rule, the destination cookie
and the round trip between them), a query-carrying case in
`lib/proxy-redirects.test.ts`, and the updated pin in
`lib/auth/heading.test.ts`. The e2e journey spec's expectations are unchanged
and still hold (a bare `/studio` gate visit produces the same redirect as
before; the query only rides when there is one).

Not verified here: the live Discord round trip against the production
project (needs a real provider account in a browser) — the owner's next
Discord sign-in from a gated link is the proof, and the unit round-trip test
pins everything up to the provider's own redirect.
