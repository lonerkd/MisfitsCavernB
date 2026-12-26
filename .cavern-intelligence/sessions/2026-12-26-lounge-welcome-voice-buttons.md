# Session - 2026-12-26: the Lounge's welcome and voice-room buttons on the shared Button (BACKLOG 3.73 Wave 4)

The welcome banner's "Got it" and "Open Learn", the empty channel's "Manage #channel", and the voice room's Join / Leave / Move here and mute buttons are now the suite's `Button` (sentence case, tokens from the primitive; mute is a pressed toggle with an accessible name). Two baseline entries leave `scripts/primitive-adoption-baseline.json` (`LoungeEmpty.tsx`, `VoiceRoom.tsx`). `paper-status-colours.test.ts` kept asserting the voice room's hand-written `--fg-strong`; it now asserts the room draws through `Button` and no raw `<button>`.

**Left, on purpose:** the channel rail's rows (a channel, a person, a suggested channel and the section toggle) are list rows, not buttons, and there is no row primitive; building one is a design call, listed rather than decided. Message actions (thread chip, reaction chips) and the panels' rows are next.

**Verified:** typecheck, lint, the Lounge unit tests (41), `e2e/lounge.spec.ts` (2) on a production build against the local stack, and a real-browser look at the welcome banner and the voice room at 1280 and 390 px.
