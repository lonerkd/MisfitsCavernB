# 2027-01-02 — CodeQL alert 48 and the phone-audit line (lane sweep)

**Open CodeQL alerts before: 2. After this PR: 1.**
- **#48** `js/identity-replacement` at `lib/scriptos/profile-b4.test.ts:185`: a test built its two-mention script with `own.replace('LAP DISSOLVE', 'LAP DISSOLVE')`, which replaces a word with itself and does nothing. Removed; the assertion is unchanged and still passes (the file's 29 tests).
- **#18** `js/weak-cryptographic-algorithm` at `scripts/demo/build.ts:62`: left open on purpose. It is md5 deriving the demo world's fixed ids, not a secret; moving to sha256 changes every id and would duplicate the demo worlds of existing accounts, so the choice between that and a written dismissal is the owner's (not yet made).

Also the nightly review's P2: `tools-and-access.md` said the phone audit covers 29 routes; that is the default mode, and the baseline now also holds the 360 px rows (126 in all). The line says both.

**Verified:** `lib/scriptos` profile test (29 of 29), typecheck-free change (a test and a doc). Not looked at in a browser: no screen changed.
