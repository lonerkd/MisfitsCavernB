# 2026-12-05 — per-slot sides, and an arc beat moves in one write (migration 20261205000400)

- **Per-slot sides (BACKLOG 4.15):** `casting_audition_slots.sides` (text, ≤ 200), written by whoever holds
  `casting.decide` like the slot's other fields. The audition day shows a "Sides" field per slot
  (`AuditionDays.tsx`), prints a Sides column and "reads …" in the copied text (`lib/casting/audition-day.ts`), and the
  candidate's notice on Issue names them.
- **An arc beat moves in one write (BACKLOG 4.8):** `public.set_arc_positions(ids, positions)`, SECURITY INVOKER, one
  UPDATE over `unnest`, raising 42501 unless every named beat changed. `CharacterCardDetail` calls it through
  `setBeatPositions`; before, a move was two updates and a failure on the second left a tie.

Persona test `tests/integration/slot-sides-arc-moves.test.ts` (owner writes, crew without the capability read only,
outsider and anon see nothing; the RPC for owner and shaping crew, refused whole for an outsider or an unreachable id,
not callable by anon). `e2e/casting-photos-audition.spec.ts` fills a slot's sides and reads them back.

After merge: apply to production, then staging, then the drift check; update STATE item 2.
