# Session - 2026-12-26: a note card can take a line (BACKLOG 3.80 D) and the audit's wider reach

**Note cards.** In link mode, pressing a note card used to say "a note cannot be linked yet". It now turns the note into an **Idea** (an open kind, `project_items`; its first line is the name, the whole text its notes, status Loose) and the card stands for it (`note` cleared, `entity_id` set), then the line is drawn as for any thing; a toast says the idea is in Things. `noteToIdea` in `lib/studio/canvas-api.ts` is two writes; if the swap fails after the idea is made the message says the idea exists. No migration: the table's one-of check allows a card to move from a note to a thing, and the existing policies cover both writes. Persona test in `tests/integration/board-canvas.test.ts` (Sam converts, Jordan can link the result, Riley cannot convert, a card with no note refuses).

**Audit.** `e2e/keyboard-audit.spec.ts` now also walks the Cast, Crew and Paperwork views (Lounge, Schedule and Admin were in it). On current `main` with a production build against the local stack: keyboard audit 0 findings, `accessibility.spec.ts` passed.

**Verified:** typecheck, lint, the board-canvas persona tests (8) against the local stack. Looked at in a real browser: `e2e/board-canvas.spec.ts` drives the board, link mode turns the note into an Idea card and links it (toast shown).
