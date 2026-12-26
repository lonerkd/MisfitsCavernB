# 2026-12-26: 3.37's "hand-written sign-in variants" item was already done

Read every spec with its own `signIn`, `login` or `function signIn` helper (33 files): all call `signInAs` inside it, including the ones that open a second browser's page. The one exception, `suspend-user.spec.ts`, signs in itself on purpose and is on the setup guard's `OWN_SIGN_IN` list. The backlog line saying such variants were left is replaced by this check. What is left in 3.37 needs the staging service key (a run against staging, a nightly sweep of `qa.*@journey.test` accounts there), the owner's deletes in production, or a flake sweep under load.

Verified: a grep over `e2e/*.spec.ts`, `vitest run scripts lib/ci`. Docs only; no spec was run.
