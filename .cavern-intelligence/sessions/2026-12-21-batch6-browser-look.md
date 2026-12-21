# 2026-12-21: design batch 6, the flex-row look it did not have (#1335)

#1335 moved controls onto `Input`/`Select`/`Textarea`, which wrap the control in a block `div.field`, so a control sitting in a flex row could shift. Looked at in Chromium (dev server, a throwaway page not committed) with the real `RelationshipMap` (kind select between two inputs and an Add button), the real `StructurePicker` beside a label, and a `Select size="sm"` + `Input style={{flex:1}}` + `Button` row (the projects sort pattern) at 800 px.
Result: every row stays on one line, controls share a 32 px height and align on the centre, the flex:1 input still takes the remaining width (the style rides on the wrapper), the select keeps its intrinsic width, nothing overflows. No fix needed.
Not looked at: `CastingBoard`, `EntityCard`, `LoungePanels` and admin audit-logs in place (they need project data or an admin session); they use the same wrapper in the same patterns as the three rows above.

Verified: Chromium bounding boxes and a screenshot of the three rows; no code change.
