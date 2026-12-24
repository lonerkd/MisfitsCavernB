# 2026-12-24: the route inventory is no longer committed, so parallel merges cannot leave it stale

- **Root cause:** `bible/inventory.md` is derived from the whole tree (its totals too) and was committed, while a branch need not be up to date with `main`. Two pull requests, each right on its own base, merged without a conflict into a file that matched neither, and `main`'s `checks` failed at its diff.
- **Change:** ignored and untracked; CI still runs `npm run bible`; the diff step and the pre-push lines are gone. `scripts/inventory-untracked.test.mjs` keeps it that way.
- **For open branches that changed the file:** merging `main` reports modify/delete; `git rm --cached .cavern-intelligence/bible/inventory.md` resolves it.

**Verified:** see the PR's Verified line.
