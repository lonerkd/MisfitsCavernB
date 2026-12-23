# 2026-12-07 — Admin › Path edits "applies when"; "Not for this project"; festival notes

- Admin › Path: every milestone has an "Applies when" field (the pickers, or JSON for brief conditions); clearing it saves `applies: null`. The rule row says when it applies.
- A milestone the brief rules out is listed as "Not for this project", reads as done, and is left out of the phase's done / total (`MilestoneState.notFor`, `computeProgress`). Tests: `lib/os/rules/applies.test.ts`, `components/progress/MilestoneList.test.tsx`.
- A note per festival submission on the project page (`FestivalRow.notes`): the owner edits it, others read it.
- No migration. Not verified: a look in a browser (no local stack in the cloud container).
- CI note: the pitch page was 0.1 kB over its performance budget with the first version of the note field; the field was made smaller rather than the budget raised.
