# 2027-01-01: the creative core's buildable leftovers (3.80)

Read 3.80 against `main` and the open PRs: no other lane holds it. Several leftovers were already built and the entry was stale (the palette's hints, the craft step, aligning form names with the new rows, people from search onto a board).

Built:
- **Approval pre-check for a pack's declared kinds (H).** `approvalBlocker` takes the ids of things whose kind the pack declares (`gatedThingIds`), so the Path panel names a sent-but-unapproved thing before the database refuses. Tests in `lib/review/versions.test.ts`.
- **Two board versions side by side (H).** `boardSideBySide` (`lib/review/boardMap.ts`) and `BoardVersionMap` draw each card as a box, marking added, taken off and changed; shown in Share › Review under "What changed since version N". Design tokens only. Unit tests plus `e2e/review-board-versions.spec.ts`, which seeds real cards and lets the database snapshot them (the trigger overwrites a seeded snapshot).
- **Palette hint and form names (A, C).** `writeHint` follows the pack; `lib/story/forms.test.ts` pins every shipped pack name to a known form.

Not done, owner or by-eye: what each pack gates (owner's call); versions of a thing's links and person-card lines (each a migration); by-eye passes (Notes split pane, phone review page, welcome). No migration written or applied.
