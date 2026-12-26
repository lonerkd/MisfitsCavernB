# 2026-12-26: the backlog index back under its size limit

`main` went red on `scripts/backlog-index.test.mjs` (the generated `BACKLOG.md` must stay under a tenth of
`backlog-detail.md`): the owner's list in §1 is carried in full and had grown past it. The §1 "Vercel usage" entry
told its history twice (each time the cap was hit and what changed); it now says the decision and what is built in
one paragraph, with the dates the cap was hit, and points to STATE's known issues for the rest. Nothing else changed.

**Verified:** see the PR's Verified line.
