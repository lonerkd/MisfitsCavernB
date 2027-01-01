# 2027-01-01: STATE records the approval-gates migration applied

After #1907 merged, production and staging both carry `20270101021450_approval_gates_declared_kinds` (applied staging first, then production, via `supabase db query --linked --project-ref … --file …`; histories repaired; both verified to hold the `own_kinds` function body and the history row; production drift workflow on the branch run 53075851998 green).

STATE.md: item 00000 gains that sentence; item 2's heading moves to `20270101021450`. From here production and staging both match `main` through `20270101021450`.
