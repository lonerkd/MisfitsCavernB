# 2027-01-01: one reader of what records name, and the readers that were missing (BACKLOG 3.79)

The shared core's link columns had writers and only some readers, and the readers each carried their own copy of the read.

- **One reader.** `useLinkedRecordCounts(column, { skipKinds })` (`components/studio/production/LinkedRecords.tsx`) now takes any of the six link columns of `production_records` (place, person, shoot day, vendor, budget line, character). Crew and Money already used it; Production reports moved onto it (its day's own wrap notes skipped, as before). `listRecordLinkSummary` built its filter from a hand-written list that left out `character_id`; it now builds it from `LINK_COLUMNS`, so a record naming only a character is read.
- **Characters.** Each card on Characters counts the role tools' records that name the character by id (costumes, makeup, stills…), each count opening its tool, and links the character's open casting calls (`jobs.character_id`, read once by `useOpenCastingCalls`). The project character is matched to the script's card by name, as the rest of the Studio does. A failed read of the records says so.
- **Call sheet.** A cast row on the call sheet links the role's open casting call, on screen only (`data-no-print`).
- **Arcs.** An arc beat linked to a scene shows the scene's current label (`arcSceneText`), so a renumbered scene reads right; the scene passport gets an **Arcs** chip counting the beats that name the scene by id, with whose arc each is. The passports share one read (`listLinkedArcBeats`, a 10-second cache that any beat write here forgets).
- **Industry rules.** The meal penalty escalates: $25 for the first unit, $35 for the second, $50 for each after (the often-quoted SAG-AFTRA figures, still placeholders a project overrides). The second meal is due 6 h after the Back stamp; with a Wrap stamp past that and no second-meal stamp in the set log, the call sheet says so, worded as conditional. Three new fields in Production rules. Rules saved before the escalation with only `mealPenaltyAmount` price every unit alike.

No migration. Left (in BACKLOG 3.79): Locations onto the shared reader and budget lines counting their records (both in other lanes' files), the contract-line mapping and a real scene link for budget lines (both need a migration).

Verified: see the PR's Verified line. The browser look and the call-sheet spec were skipped by the owner's ruling of 2027-01-01 and wait in BACKLOG §2.
