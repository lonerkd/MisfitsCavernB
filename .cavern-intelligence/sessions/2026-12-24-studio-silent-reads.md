# 2026-12-24: Studio reads that failed quietly, and Escape after printing

- A failed read now says so with Retry, instead of looking like an empty answer: starting budget templates and fringes (Money), tax profiles, vendors (Money and Paperwork), signature requests, the budget total on Purchase orders, the notes checklist, credit requests, the pitch deck's characters, and the library offered on a casting shortlist.
- While the crew is unread, the casting board no longer says no crew is recruited, and Paperwork will not print an index without names.
- Printing moved the keyboard into the hidden print frame, so Escape did not close the Print suite dialog. `lib/print/print.ts` gives focus back on `afterprint`.
- Seen and left: link targets in records (`useLinkTargets`, the field stays typed text by design), the breakdown's script suggestions, shot-note hints, the workflow ticks, and the people list on a board card.

**Verified:** see the PR's Verified line.
