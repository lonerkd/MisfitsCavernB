# 2026-12-25: two specs use the shared sign-in (BACKLOG 3.37)

`e2e/accessibility.spec.ts` and `e2e/keyboard-audit.spec.ts` repeated, line for line, the body of `signInAs` (`e2e/support/stack.ts`); they call it now. `scripts/e2e-setup-guard.test.mjs` gains a check that no other spec repeats those steps, with the specs that sign in differently on purpose named and explained (the island retries while the form hydrates; the suspension spec expects the sign-in to fail; the auth, legal, smoke and theme specs drive the sign-in page itself; the community spec signs in from the page the redirect left it on).

Not changed on purpose: those nine. **Not run:** the two specs against a local stack (none in this container); the replaced lines are the same statements as `signInAs`, and the typecheck of `e2e/` and the guard pass.
