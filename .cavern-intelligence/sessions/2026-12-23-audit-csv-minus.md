# 2026-12-23: audit export, a minus before a line break

A cell starting with `-` then a line break now gets the formula apostrophe (the pattern used `.`, which stops at a newline). Follow-up from the #1396 review.

**Verified:** `vitest run lib/audit lib/print`; the new case failed before the change. No screen changed.
