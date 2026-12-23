# Brain decisions migration (Global Brain layer 2, data half)

What it does: adds `brain_decisions` — the project brain's per-person decision
log. One row per (project, need, user): a person can dismiss, approve or defer
a need the brain raises, with an optional reason; re-deciding upserts, clearing
deletes. Visibility is strictly per-user (you only ever see your own calls);
writes additionally require project access. This is the storage half of Layer 2
(Memory): the app half that reads and writes it ships separately, on top.

Verified: persona integration test (tests/integration/brain-decisions.test.ts)
covers owner/crew/outsider visibility; the migration is additive only (new
table, new policies, no existing object touched); schema fingerprint and
database types regenerated to match.

Left: apply to production, then staging, after merge; then the app half
(wrapper + memory derivations + dismiss affordances) rebased onto the merged
main.
