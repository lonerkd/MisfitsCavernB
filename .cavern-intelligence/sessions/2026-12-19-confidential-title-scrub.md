# 2026-12-19 — The owner's confidential project out of the repo

Owner, Dec 12: nothing from his real account in the repo, above all nothing
from his confidential retake project (screenshots, text or details).

## Shipped
- Every mention of that project's title in code, tests, session notes, docs and
  the design mock-up is replaced with a neutral title ("The Pier") or a plain
  description ("Pre-production shape" for the lifecycle fixtures). The board
  search test's logline was a plot detail; it is a neutral line now, and its
  queries follow it.
- The title page test used the owner's full name as the script's author; it is a
  made-up name. The owner's name stays where it is meant to be public: the legal
  pages' operator and the footer copyright.
- The two "e.g." placeholders on New project and Welcome use the neutral title.
- The rule itself (`tools-and-access.md` §10, the staging demo note) now names
  "the owner's confidential retake project" instead of its title.

## Not done
- Git history still holds the old text; rewriting it would break every clone and
  open branch (RULES 6), so it stays. The rule keeps new text out.

Verified: `git grep -i` for the title returns nothing; typecheck 0, lint 0 errors,
the 11 touched test files pass (67 tests).
