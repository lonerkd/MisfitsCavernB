# 2026-12-26: the backlog index back under a tenth of the detail

`scripts/backlog-index.test.mjs` requires `BACKLOG.md` to stay under a tenth of `backlog-detail.md`; owner-list additions had taken
it to 29,049 bytes against a 28,724 limit, so `checks` failed on `main` and on every open pull request. #1708 shortened "Vercel usage" first (28,321 bytes left, 344 under the limit); this joins the two required-check items into one. Main then went over again (28,408 against 28,038, after #1697 moved more into the owner list and the detail shrank), so the Stashes and 3.36 items are shortened too: the index is 27,731 bytes, 240 under. Open PRs that move more text into the owner list will push it
up again; the list itself, not the guard, is what to keep short.

**Verified:** `npx vitest run scripts/backlog-index.test.mjs` (2 pass), `npm run sync-intel`.

Later the same day (Lane D): `main` went red on the same test after two docs PRs merged one after the other. The 4.12 version-history proposal moved from §1 into 4.12's own entry, with a one-line pointer left in §1; the index is 27,559 characters against a limit of 28,047.
