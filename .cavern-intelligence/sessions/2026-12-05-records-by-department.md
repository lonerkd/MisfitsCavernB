# 2026-12-05 — Crew save in their own department's tools

Owner decision (2026-12-05, Project OS plan owner calls, confirmed on a decision card: "Own department only").

- Migration `20261205000600_records_by_department.sql`: `production_record_departments` (kind → department, `*` for every kind; read by all, written by admins), `internal.can_write_record`, `public.my_record_kinds`; the add, edit and remove policies on `production_records` now check it (money kinds keep `budget.write`).
- Who writes what: owner and leads everything; Production, Direction and Other (multi-hyphenate) everything; each department its own kinds; anyone on the crew logs safety; a contributor with no craft named everywhere (decided here: nothing to narrow by, and existing crews keep working until the owner names crafts).
- Client: `myRecordKinds` (shared for 5 s per project), `useSettingsList` returns `canWrite` and refuses a save early with the reason; 22 views hide Add, edit and delete for readers and show `ReadOnlyNote`.
- Tests: `tests/integration/records-by-department.test.ts` (10), `production-records.test.ts` clears Jordan's craft (the helper's "Production designer" is Art now), unit tests for the hook and a reader case for every view.
- Review (code-review skill, medium) found and fixed: safety was a hand list of departments (now a rule, so a new department is covered); the read-only note blamed the department for viewers and money tools (now three reasons: read only, the budget, the department); the write-rights answer was cached across a sign-out (now cleared on any auth change, and asked again on focus).
- Found and left (backlog 3.38): the map's department and kind are free text, not checked against `crafts` or the kinds CHECK; the policies call the definer per row (fine at today's sizes); the Director notebook's change notice now needs write access to director notes (directors, producers, leads), which is intended.
- Left: an admin screen for the map (slice 2's rule screens).
