# Companion formats' approval gates, in the UI (2026-12-06)

Slice 4, last code-only piece. A project's phase gates (the client must approve before a phase is left) now follow its companion formats as well as its main format in the UI: `gatesFor` (`lib/os/packs.ts`) unions them in phase order, `readSignals` carries the companion list (`signals.packs`), and `PhasePanel` uses the union before it asks for the client's approval. The earlier note (#1012) said gates stay the main format's; this replaces that.

The database enforces gates from the main format alone (`internal.projects_approval_gate`). Making it enforce the union is a migration, drafted by hand in `plans/2026-12-06-companion-approval-gates.sql` and deliberately not in `supabase/migrations/`: this container cannot run the local Supabase stack, so it was not run and `schema.fingerprint` could not be regenerated. Until it ships, a companion's gate stops the move in the UI only (the main format's gate is still enforced everywhere). A session with Docker moves the file in, runs `db:reset`, `db:drift -- --update`, `db:types`, adds the persona test described at the top of the draft, opens it solo, and after merge the owner applies it to production then staging.

Verified: typecheck, lint, `npm run test`, a unit test for `gatesFor`. Not verified: the SQL (never run) and a look in a browser (staging preview after merge).
