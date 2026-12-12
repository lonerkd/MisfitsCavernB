# 2026-12-12 — The two reorders refuse an older offline replay (3.65 offline)

Owner Dec 12: "get working now, work w what u have". The offline queue now
sends `p_made_at` with `set_arc_positions` and `set_paper_edit` (PR for the
offline queue); this is the database half.

## Shipped
- Migration `20261212000900_reorders_refuse_stale_offline.sql`:
  `character_arcs` gains `updated_at` (default `now()`, the shared
  `update_updated_at` trigger). Both RPCs take an optional
  `p_made_at timestamptz`; when it is set and any row the call would move
  changed after it, they raise `PT409`, which PostgREST answers as HTTP 409
  with code `PT409` and the queue reads as "changed since you made this".
  Without `p_made_at` they work as before. Still invoker, authenticated only.
- Types: both RPCs' `p_made_at?`, `character_arcs.updated_at`.
- Tests: `slot-sides-arc-moves.test.ts` and `transcripts.test.ts` each prove
  a stale call is refused with 409 / `PT409` and a fresh one goes through.

## Verified
Integration (local stack): those two files, 17 passed. `tsc` clean.
Not verified: a real offline replay on a device against production.

## Apply
Paste `20261212000900` into production, then staging, then dispatch the
drift check. Order with the offline-queue PR does not matter: an old app
sends no `p_made_at`, and a new app falls back to the old call on 404.
