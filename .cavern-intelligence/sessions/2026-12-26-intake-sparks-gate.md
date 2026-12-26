# 2026-12-26: the Sparks gate (BACKLOG 3.87, 3.88 slice 4, P4a)

Capture keeps an intake row for each note and link it has already put in the Library, and it names no source, so those
rows read `paste` and would show as sparks nobody promoted. This migration makes them tell themselves apart without
rewriting a row.

- `20261227010000_intake_sparks_gate.sql`: the `intake_items.source` default becomes `capture`; `public.intake_gate` is one
  row (`legacy_before`, the moment the default changed), RLS on, one SELECT policy for signed-in people, no writes for
  anyone, the service role included. No definer, no trigger, no index, not in the event log. Drops and deletes nothing.
- The read rule is `lib/intake/visible.ts` `isSpark` (built earlier, #1683); the list's `view=sparks` (P4b) uses it in the
  query.
- Capture and the Library's link paste both keep their bookkeeping row through `keepOnce`, which now names `capture`
  (`addIntake` takes an optional source). Both record something already in the Library, so both stay out of Sparks; the
  Library paste is not labelled `paste`, because a `paste` row after the gate is a spark and would show a link that is
  already in the Library as one nobody used.
- **The owner's relabel (build pack flag O1), decided 2026-12-26:** Peter said yes to relabelling the old rows. On
  2026-12-26 production and staging hold no intake rows at all, so a relabel migration would change nothing and is not
  written; the gate and the explicit label cover every row from here on.
- `tests/integration/intake-sparks-gate.test.ts`: the default reads `capture`, a named source stays, Capture's exact
  columns still insert, one gate row, signed-in yes and signed-out no, nobody writes it, and the file rewrites no row.

**Verified:** applied the file to staging (srltiosyxvvtlsitiqqy); the default reads `'capture'::text`, one gate row, the
table's ACL is `authenticated=r` only; a rolled-back Capture-shaped insert as a signed-in owner read `capture`, `kept`; the
fingerprint lines are staging's own. `npx tsc --noEmit` clean. The integration file runs in CI's `database` job (the local
stack cannot start in this container). Production follows the canon's R-M order (it drops and deletes nothing).
