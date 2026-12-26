# Session - 2026-12-26: the Lounge chat header on the shared Button (BACKLOG 3.73 Wave 4, Lounge identity, first slice)

The chat header's four controls (Search, Pinned, Manage, and "Channels" on a direct message) were hand-styled buttons in uppercase mono with inline borders. They are now the suite's `Button` (quiet, small) with an icon and a sentence-case word; the word still drops away on a phone (`mc-lounge-label`), and each keeps its accessible name. The adoption baseline for `ChatHeader.tsx` goes from 5 raw buttons to 1 (the phone back chevron). **Left of the Lounge's identity:** the channel rail rows, the welcome banner's buttons, the panels, message actions and the voice room, each still raw.

**Verified:** typecheck, lint, the Lounge unit tests, `e2e/lounge.spec.ts` (2 passed) against a production build on the local stack, and a look at the Lounge in a real browser at 1280 and 390 px (the header reads as quiet buttons; on the phone only the icons show).
