# 2026-12-13 — The print suite (MIX)

Lane C, part 2: the print suite the owner approved — a dedicated hub,
local pairs kept where printing is part of the act, scattered pairs
routed into the suite.

## Shipped in this PR
- **Hub** (Office › Print suite, `?tab=production&section=print`):
  `lib/print/suite.ts` catalogues every printable document — the named
  documents plus every live record tool from `RECORD_PRINT`, retired
  kinds excluded — grouped ScriptOS / shoot / Write / Library / Prep /
  Shoot logs / Post / Office, searchable, each whole card into the tool
  that builds it from the data on screen there. The catalogue never
  rebuilds a document from stale copies.
- **Routed in**: `PrintButton` everywhere else is now one Print suite
  button opening `PrintSuiteDialog` — this document's Print / PDF, CSV
  (Excel for the budget) and the way to the hub. The record tools
  (`PrintRecordsButton`), the editor's package and the mood board route
  the same way; their hand-rolled pairs are gone.
- **Kept local**: ScriptOS (change report, change list — `local` on
  `PrintButton`) and the call sheet, which gains its CSV beside
  Print / PDF and Sides on the day.
- E2E: casting/character/world specs open the suite before printing;
  `studio-ia` asserts the hub, its local groups and a document card.

## Verification
Unit: suite catalogue (local set, every live record tool once, group
order), PrintButton routing + local pair, PrintRecordsButton through
the suite, hub + dialog rendering, studio sections/tabs. Typecheck and
targeted lint locally; build and the full gate in CI. Not verified: the
owner's eye on the hub and a real print dialog on a device.
