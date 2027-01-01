# 2027-01-01: a pickup day on the call sheet

Owner, 2026-12-27 ("yes on all them"): a way to mark a pickup day.

- Migration `20270101130000_call_sheet_pickup_day.sql` (written, not applied anywhere; applying needs the owner's yes): `call_sheets.pickup boolean not null default false`. Additive, existing RLS unchanged, fingerprint and `database.types.ts` regenerated.
- Call sheet editor: a "Pickup day" switch under Weather; the printed sheet starts with "Pickup day: shots missed or added after the main schedule."
- Tests: `tests/integration/call-sheet-pickup.test.ts` (Sam marks it, Jordan reads it, Riley sees nothing and cannot write), print cases in `lib/studio/call-sheet-safety.test.ts`, and `e2e/call-sheet-safety.spec.ts` toggles it and reads the printed sheet.

Issued snapshot (added the same day): `internal.call_sheet_snapshot` carries `pickup: true` only when it is one (an ordinary sheet issues the same snapshot as before), `internal.call_sheet_message` says "pickup day" when it changed, `lib/studio/call-sheet.ts` compares it ("changed since issued" names it), and the crew's `/call/[id]` page shows it. Both functions are replaced inside the same unapplied migration, bodies as in `20261122000700`. Tests: the integration test issues twice and reads the snapshot and the notice; `e2e/call-sheet-safety.spec.ts` checks the crew's page.
