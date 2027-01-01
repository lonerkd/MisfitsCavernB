# 2027-01-01: a pickup day on the call sheet

Owner, 2026-12-27 ("yes on all them"): a way to mark a pickup day.

- Migration `20270101130000_call_sheet_pickup_day.sql` (written, not applied anywhere; applying needs the owner's yes): `call_sheets.pickup boolean not null default false`. Additive, existing RLS unchanged, fingerprint and `database.types.ts` regenerated.
- Call sheet editor: a "Pickup day" switch under Weather; the printed sheet starts with "Pickup day: shots missed or added after the main schedule."
- Tests: `tests/integration/call-sheet-pickup.test.ts` (Sam marks it, Jordan reads it, Riley sees nothing and cannot write), print cases in `lib/studio/call-sheet-safety.test.ts`, and `e2e/call-sheet-safety.spec.ts` toggles it and reads the printed sheet.

Not done: the flag is not part of the issued snapshot, so flipping it after a sheet is issued does not read as "changed since issued", and the crew's `/call/[id]` page does not show it yet; both need the snapshot function replaced (a definer change), held for the owner.
