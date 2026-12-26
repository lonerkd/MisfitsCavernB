# Session - 2026-12-26: the primitive state matrix page (BACKLOG 3.89)

`/dev/primitives` (`app/dev/primitives/page.tsx`) shows Button (every variant by size, disabled, loading, a long label), Input (empty, filled, floating label, disabled, error, long text) and Chip (default, selected, disabled, small, long) side by side, so a change to a primitive is one screenshot. It sits outside `(suite)` on purpose: the proxy still requires a sign-in, it is not a product page (no island or keymap context), and a production deploy (`VERCEL_ENV=production`) answers 404. Hover, focus and press are for the person at the keyboard; reduced motion is the system setting. No migration.

**Verified:** typecheck, eslint, `lib/island` tests (coverage file unchanged, keymap passes). **Not looked at in a browser.**
**Left:** the other primitives, added as each is changed.
