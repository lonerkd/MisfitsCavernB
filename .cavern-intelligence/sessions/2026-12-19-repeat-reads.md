# 2026-12-19 — Every page load stops acting as a fresh sign-in, and the project page stops reading its signals three times

**Why:** BACKLOG 3.76. Measured on the owner's account in a real browser after the earlier speed work: Home finished its
reads in 4.6 s (16 s on Dec 12) and the project page in 3.8 s (14.5 s), with two causes left.

**1. The repeated SIGNED_IN.** Supabase's client repeats SIGNED_IN for the session a page already has (as the page loads and
whenever the tab comes back into view). `lib/os/boot.ts` treated each as a sign-in: it read the account, its preferences and
its settings again and wrote a "Signed in" row to `audit_logs` on every page load (so the admin activity count of logins was
really a count of page loads). `lib/os/uiPrefs.ts` and `components/shell/AccountPrefsSync.tsx` read the preferences again too.
New `lib/os/auth-change.ts`: `accountChangeFilter()` (true only when the signed-in account changes; each subscriber gets its
own, seeded by its INITIAL_SESSION) and `signInNeedsLog()` (one audit row per real sign-in, keyed on `last_sign_in_at`, so a
Google sign-in that lands with the session already made is still logged once). Boot also skips TOKEN_REFRESHED for the
account it has.

**2. The signals read three times.** The project page's phase panel re-read everything fresh on `focus` and again on
`visibilitychange` (both fire together), and the brain, which reads after the page's own reads (up to five seconds later),
missed the shared read's 5 s reuse window. `useProjectProgress` now re-reads on coming back through the shared read (fresh
only after a change is announced), and `FACTS_TTL_MS` is 15 s (a change made in this tab still forgets the read at once).

**Tests:** `lib/os/auth-change.test.ts`; `lib/os/boot.test.ts` (a repeated SIGNED_IN reads the account once and logs one
sign-in; it failed before the change); `lib/hooks/useProjectProgress.test.tsx` (focus reads through the shared read, a change
is fresh).

**Not verified:** on the owner's account after deploy (the request counts should drop on both pages).
