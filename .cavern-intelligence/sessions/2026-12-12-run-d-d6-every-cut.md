# Run D D6 — every cut named (2026-12-12)

Backlog 3.71, D6: the only schema part of Run D. Migration
`20261212110000_post_cut_kinds.sql` adds to `post_cuts`: `kind`
(rough/fine/locked/trailer/social/screener/other, default rough),
`parent_cut_id` (composite FK to the same project's cuts, set null when the
parent is deleted, never its own parent), and `deliverable_key` (the
finishing `DELIVERABLE_KEYS` vocabulary). Additive only; existing rows read
as rough cuts. Row security is unchanged — the existing policies cover the
new columns and the lock guard freezes a locked cut's kind/lineage too.
Snapshot and generated types updated in the same change; persona test
`tests/integration/post-cut-kinds.test.ts` (owner names, crew reads, outsider
sees nothing, cross-project parent refused, locked cut cannot be renamed).

Cut review groups cuts by kind with lineage ("from Rough v2") and deliverable
("for Trailer") on the row; the add form and a "Name this cut" panel set
kind/parent/deliverable; finishing deliverables name their linked cut.
Pure helpers in `lib/studio/cuts.ts` with tests; e2e cut-notes extended.

Verified: targeted vitest (cuts), typecheck. Build and full local gate run
before the PR opens; CI database job builds the migration and compares the
fingerprint. Migration applies to production then staging by hand after
merge (owner step, additive); until then the deployed client must not write
the new columns — merge and apply in the same sitting.
