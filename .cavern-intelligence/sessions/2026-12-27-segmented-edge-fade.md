# Session - 2026-12-27: SegmentedControl dissolves at an edge that hides a choice

A long `SegmentedControl` already scrolled inside its pill on a phone but gave no sign that a choice was out of view (Admin › Support's status filter lost "All" at 390 px). It now wears the same edge fade as `TabStrip` (`useEdgeFades` and `.mc-edge-fade`): shown only on a side that still hides something, gone when everything fits, and the chosen segment is scrolled into view when it changes or starts hidden.

**Verified:** typecheck, lint, the control's unit test (two cases: the existing one and a new one for scroll-into-view and no fade when it fits), and a production build against the local stack with a local test admin: the Support filter at 390 px shows the fade at rest and scrolls to "Resolved" when picked, with both fades. Follow-up: `/dev/primitives` is not served by a production build, so the primitive matrix picture in #1870 was not looked at; its owner should check the control there.
