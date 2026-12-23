# 2026-12-05: wrap-up of the alignment session

**Shipped (all merged):** #963, #972, #974 (the last Studio undo items; migration `20261205000200` applied to production then staging, drift green), #975 (STATE records it), #987 (the alignment audit's doc fixes) and #991 (the rest of the backlog compared with the code). Migration history: production and staging now list `20261203000100`, `…200`, `…300` and `20261204000100` (rows added after checking each object).

**Kept so nothing is lost:** the agents' full reports are in `archive/2026-12-05-alignment-audit/`; everything the audit found and did not fix is BACKLOG 3.63; the verified summaries are in the two audit notes.

**Not verified:** the labour Undo was only persona-tested, not looked at in a browser; the agents' reports are model output read against the code, nothing was run; backlog items marked "not checked" in the two notes (the SQL bodies of most migrations, `plans/` as documents, UI behaviour, most of 3.28).

**Needs the owner:** deleting the dead remote branches; `cavern-offline`; rotating the old CourtListener value; the 3.18 day-renumbering call; BACKLOG 3.61's meaning. STATE's migration line is another session's to keep (main is at `20261205000800`).

**Verified:** `npm run sync-intel`, `node scripts/check-state-facts.mjs`; docs only.
