# 2026-12-21: the narrow tool strip and the breadcrumb are links too (3.75 item 3b, the last of it)

**What:** `SectionToolStrip` options carry their path address (`/studio/<section>/<tool>?project=<id>`) and `TabStrip` moves in place on a plain click when an option has both an address and a handler (a modified click goes to the browser); the breadcrumb's section button is the same kind of link as the rail's. `TabStrip` callers with an address and no handler (the admin shell) are unchanged.

**Left:** nothing of item 3b; the split pane and Map names remain Peter's call.

Verified: unit tests (`StudioSections.rail.test.tsx` 3, `components/ui`, `components/admin`: 113 passed), tsc, eslint; production build on the local stack and `studio-ia`, `sound-phone`, `studio-phone-overflow` specs: 8 passed, 2 skipped.
