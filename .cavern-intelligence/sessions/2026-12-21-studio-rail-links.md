# 2026-12-21: the Studio rail items are real links (3.75 item 3b, the rest)

**What:** every item of the Studio's section rail and tool rail is now an anchor to its path address (`/studio/<section>/<tool>?project=<id>`), still with `role="tab"`, so open-in-new-tab, copy link and middle-click work. A plain click still moves in place through the same handler; a click with Ctrl, Cmd, Shift or Alt, or a non-primary button, is left to the browser, and the path redirects to the query address (#1280). Keeping `role="tab"` meant none of the ~30 specs that click `getByRole('tab')` had to change.

**Left:** the narrow screen's `TabStrip` and the breadcrumb still move in place without an address; the split pane and Map labels (Story / Production / Share) are a naming call for Peter.

Verified: unit test `StudioSections.rail.test.tsx` (hrefs, in-place click, modifier click), tsc, eslint; production build on the local stack, and `studio-ia` (now also asserts the href and no underline), `studio-journey`, `readiness`, `finishing-path` specs: 5 passed.
