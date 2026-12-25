# 2026-12-25: the search knows the page it was opened on (4.7)

- **Scope:** the backlog line said "context-aware commands" with no more; the request called it "amounts". Built the part that needs no new product decision: the search opened with nothing typed (after Recent) omits the command that opens the page you are already on, and leads with that area's group. Typing is never filtered by the page.
- **Not built:** commands that act on the selection or the caret's line (needs a decision on which commands and where they appear); a share by character in Compare (still owner-held).
- Tests: `lib/os/context-commands.test.ts` (4), `e2e/palette-context.spec.ts` (editor and Home).

Verified: tsc, eslint on touched files; context-commands unit tests; local stack with a production build: `palette-context`, `search` and `shortcut-search` specs pass. Not verified: a real phone.
