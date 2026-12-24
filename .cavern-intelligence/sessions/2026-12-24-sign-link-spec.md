# 2026-12-24: browser spec for the signing link (BACKLOG 3.49)

`e2e/sign-link.spec.ts`: a signed-out stranger opens `/sign/<token>`, is told what is missing, signs, and it stays signed after a reload; a decline keeps its reason; an unknown link says so. The database rows are checked, not only the screen.

**Verified:** 3 of 3 passed against the local stack and a production build; typecheck and lint.
