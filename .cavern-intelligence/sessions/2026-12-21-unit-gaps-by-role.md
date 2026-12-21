# 2026-12-21: unit gaps by role (brief Slice 5)

**Default (derived from existing roles, no new data):** `KIND_DEPARTMENTS` in `lib/brain/units.ts` says which departments (the guide's `departmentOf` vocabulary: writing, sound, art, production, post, direction…) answer each kind's questions: chapters and readers to writing, tracks and sessions to sound, concepts and rounds to art, guests and sponsors to production, and so on. `unitGaps` takes the viewer's department: someone who holds a craft sees the gaps of their own department's kinds and of any unnamed kind; the owner, and a viewer whose craft maps to no department, see all. `assemble` passes `departmentOf(viewer.role)` for non-owners.

**Reversible / editable:** the table is one object; removing an entry makes that kind everyone's.

**Left:** the per-field split inside a kind (a kind goes to whole departments, not to single fields); an admin screen for the table.

Verified: `tsc`, eslint, `lib/brain` unit tests (112 passed; a guest gap is shown to production, the owner and an unmapped craft, and hidden from sound). No screen is new.
