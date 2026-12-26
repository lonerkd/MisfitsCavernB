# The money spec says which field emptied

**What it does:** `e2e/money.spec.ts` asserts "What for" and "Amount" still hold their values before clicking "Add spend". The spec passed only on retry on 2026-12-21 and 12-23 with that button disabled until the timeout. No app change.

**Verified:** typecheck and eslint on the spec; the spec passed in CI (run 51864061815). The fault was not reproduced in 45 repeat attempts (runs 51860776465, 51861612476 slowed 6x, 51862568889 with the loading hold from before #1412), and the form was never re-created.

**Left:** the cause is unknown. The next failure should name the emptied field; if both hold their text, look at the form's busy state.
