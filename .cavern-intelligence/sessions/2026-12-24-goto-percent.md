# 2026-12-24: Go to takes a percentage (4.7)

`resolveGoTo` reads `50%` as the page that far through the script (`round(percent / 100 * (pages - 1))`, so 0% is the first page and 100% the last) and returns the same `page` target the box already jumps with; the line under the box says `50% · page 7 · <heading>`. More than 100% and a script with no pages are refused with a reason. The placeholder reads `12 · p12 · 50% · a name`.

Tests: `lib/scriptos/goto.test.ts` (3 new), `e2e/editor-goto-percent.spec.ts`.

**Queued next (4.7):** multi-caret across a co-writer's edit (today it drops the extra carets), Tab and autocomplete acting on every caret.

Verified: tsc, eslint on the changed files, `goto.test.ts` 20 passed; local stack with a production build: `editor-goto-percent.spec.ts` passed (Ctrl+G, 50% names a page, 120% is refused, 100% names the last page, Enter closes the box). Not verified: a phone, and a screenshot read by eye.
