# 2026-12-24: a click straight from a text field was lost under the island

- **Seen:** `call-sheets.spec.ts` failed intermittently at Send to crew, with no request sent. Mouse-down landed on the button and mouse-up on the island.
- **Cause:** typing shrinks the island to a dot, and `focusout` grew it back at once, between the press and the release. A button under it lost the click, for people as well as the spec.
- **Fixed:** the island comes back after the pointer is released (`lib/island/after-press.ts`).

**Verified:** see the PR's Verified line.
