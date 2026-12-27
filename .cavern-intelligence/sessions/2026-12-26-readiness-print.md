# 2026-12-26: the readiness board prints (BACKLOG 3.45)

- **Built, no migration:** a Print suite button on Production › Readiness (`lib/studio/readiness-print.ts`): every scene by shoot day with its state (Ready, Blocked, Shot, Wrapped) and what is still missing in words (optional checks left out), counts of ready, blocked and shot in the header. It prints the same state the board shows (the brain's days), not a second derivation. Unit tests (2) and `e2e/readiness-print.spec.ts` (the real CSV).
- **Read and left alone (checked, not gaps):** the Director's notebook already prints through the records registry (`RECORD_PRINT.directorNotes`); On set is the live day (the call sheet is its document); Weather is an outside forecast with nothing the project owns to hand over.
- 3.45's "each tool prints through the kit" has no known gap left among the Production tools.
