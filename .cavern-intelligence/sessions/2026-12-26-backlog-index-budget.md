# 2026-12-26: the backlog index has a fixed size budget

`scripts/backlog-index.test.mjs` required the generated `BACKLOG.md` to stay under a tenth of `backlog-detail.md`.
That bound moves the wrong way as the backlog is worked: closed items shrink the detail file, and their owner-only
remainders move into §1, which the index carries in full. It turned `main` red twice on 2026-12-26 (#1708 trimmed §1
once; the next lane's closures broke it again within the hour). The index is what every session loads, so what matters
is its own size: the test now holds it under 32 KB (it is about 28.8 KB). When it nears that, trim §1. RULES 10: a
check that is wrong for how the repository is used is improved in the PR that meets it.

**Verified:** see the PR's Verified line.
