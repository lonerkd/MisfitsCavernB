# 2026-12-11 — asterisks on revised lines in the script PDF

A locked script's PDF already keeps page numbers and A pages (`locked-pages.ts`). It now also marks every new or changed line with an
asterisk in the right margin (`changedLineMarks`, the same line matching the page labels use; blank lines never marked), against the
newest locked draft. No locked draft or no lock: no asterisks. No migration.
Verified: `locked-pages.test.ts` (two new cases), `lib/scriptos` suite; rendered a real PDF in a vitest run with the revision fetch mocked and
looked at page 1: the changed action line, the new scene heading and its action carry `*`, the unchanged scene heading and dialogue do not.
Not verified: a script long enough to span lettered pages, and the print in a PDF reader other than poppler.
