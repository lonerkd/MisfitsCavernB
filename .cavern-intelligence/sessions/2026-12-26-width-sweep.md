# Session - 2026-12-26: the 390 and 1440 width sweep, and a guard for it (BACKLOG 3.89)

The sweep (design-language.md "Visual sweep") run by machine on the demo project, on a production build against the local stack: all 28 default routes of `scripts/theme-scan.mjs` at 390 (phone) and at 1440, plus `/studio` tools, `/split`, `/showcase`, `/direct`, `/cavern`, `/welcome`, `/crew`, `/jobs` and `/call` (`/community`, `/today` and `/hub` redirect to `/` by design), and the 13 click states at 390: **no page scrolls sideways at either width, and every piece of text reads in Paper.** Nothing to log in the ledger from this pass.

The scan now fails a screen that scrolls sideways at its width (`scrollWidth` over the viewport, naming the widest element), so the next regression is caught where text contrast already is (the `mobile-audit` job; not a required check). **Not covered:** a long title, an empty project and a dense one (the demo project only), the look of the pages (a person's eye), a real phone.

**Verified:** `node --check`; the scan runs above (390: 28 screens and 13 states; 1440: 28 screens).
