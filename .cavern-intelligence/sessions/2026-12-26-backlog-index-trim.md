# 2026-12-26: the backlog index back under a tenth of the detail

`scripts/backlog-index.test.mjs` requires `BACKLOG.md` to stay under a tenth of `backlog-detail.md`; owner-list additions had taken
it to 29,049 bytes against a 28,724 limit, so `checks` failed on `main` and on every open pull request. Two owner items were
shortened without losing a decision or an action: "Vercel usage" (its history lives in `tools-and-access.md` §7 and STATE) and the
two required-check items, now one. The index is about 27,600 bytes. Open PRs that move more text into the owner list will push it
up again; the list itself, not the guard, is what to keep short.

**Verified:** `npx vitest run scripts/backlog-index.test.mjs` (2 pass), `npm run sync-intel`.
