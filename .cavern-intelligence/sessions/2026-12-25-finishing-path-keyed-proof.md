# 2026-12-25: the finishing path counts keyed steps, and a followed step must still hold its proof (BACKLOG 3.52 a, b)

Migration `20261225100000_finishing_path_counts_keyed_proof.sql` (not applied; the owner's say-so is needed): `project_progress` counts
only keyed `post_items` once any keyed row exists (hand-typed lookalikes stop holding the pipeline and deliverables milestones), and
`post_step_blockers`' `after:<key>` now holds while a followed step is not done or has blockers of its own (a mix whose file was
deleted no longer unblocks the stems). The recursion must not run for every row of the project (it did at first and overflowed the
stack): the followed step is fetched through a `lateral ... offset 0` subquery.
Verified on the local stack after `db:reset`: `finishing-path.test.ts` 16 pass (the "proof goes" case now also shows the master and
the picture master blocked); the whole integration suite 186 files, 1332 tests pass. The fingerprint is regenerated.
