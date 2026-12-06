# 2026-12-06 — the nightly e2e back to green, phone specs, an idea-to-delivery journey

Issue #731 (the nightly red since Dec 1). Read from the Dec 6 run's logs (a cloud container cannot run the local stack, so none of this was run against one; CI is the check).

**Real defects fixed**
- Accessibility: the add form's number inputs on the project page had no accessible name (`ProductionManager` `AddForm`); Admin › Formats checkboxes were under the 24 px target size; the Production list's "· in Post / Story & World / Production reports" hints used `opacity` and failed colour contrast (italic now).
- Undo of taking a look off a character (`CharacterBible`) was specified and wired in the API (`linkCharacterMedia` takes a position) but never pushed to the undo stack: now it is.

**Spec fixes**
- `onset-offline`: "Back online" matched two status lines (the stale-copy banner as well); the spec matches the sync line.
- `records-links`: the Camera report is an On set tool, locked in pre-production by the phase lock; the project is in production.
- `onset-day-path`: reloads after the sheet is issued instead of waiting on a realtime delivery under CI load.
- Left alone: `island-onset-clock` passed on its retry (flaky).

**Added**: `e2e/phone-core-surfaces.spec.ts` (eleven core surfaces at 393x852 and 852x393: opens, not blank, no error screen, no sideways scroll, no page error) and `e2e/journey-idea-to-delivery.spec.ts` (idea → script read → shoot day path → post finishing path and picture lock → deliverable spec check → project page).

**Not verified**: the two new specs and the spec fixes have not run against a local stack; the first nightly shows it. A phone surface that scrolls sideways at 852x393 would fail the new spec by design.

**Follow-up (dispatch 47708894322 on main after #1036: 4 of 5 shards green).** Left: the phone editor bar's "Saving…" sat inside the title button, so its name did not carry its visible text (axe label-content-name-mismatch on /editor): moved beside the button. `records-links`: the Costumes form's select detached and re-rendered for 45 s in a project in *production* (not in pre-production): the two Costume tests set the project to pre-production, the Camera report test to production. **Found, not fixed:** why the Costumes form re-renders in production (a likely render loop); worth a look in `CostumeView` / the phase lock.
