# 2026-12-12 — ScriptOS 3.70 remainder 1: rail de-stack, whole-card headers, Presence verbs

Owner Dec 12 01:09 "Go" — the named 3.70 remainder in ledger order.

## Shipped in this PR
- **Analytics closed by default** in the Script rail; a `?panel=script`
  deep link (the milestone that points at the character numbers) still
  arrives with it open.
- **Character Report folded into Timing's Who speaks**: each row expands
  to share of dialogue (bar + %), words a line, shares-scenes-with, and
  the rename form. The separate section and its duplicate numbers are
  gone; `charStats`/`onRenameCharacter` left the rail props.
- **SectionHeader is whole-card** (owner Dec 3): clicking anywhere on a
  section header toggles it; the header's own actions (Compare, Lock,
  + Add Selected) keep their clicks.
- **Character Presence cells are verbs**: a lit cell jumps to that scene;
  an unlit cell stays plain absence.

## Verification
Typecheck, targeted eslint, ScriptAnalytics tests (17) locally; full
suite + build before push, results on the PR's Verified line. E2E:
character-rename walks the new path (Analytics → details → Rename);
runs in the scheduled suite.
