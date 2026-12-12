# Island loadouts/duets (3.69 slice 4) — 2026-12-12

Owner approved the remaining owner calls Dec 12 ("Okay on em"): Run D
lifecycle + loadouts. This PR is loadouts/duets, the last island slice.

- `lib/island/loadouts.ts`: device-local pinned hot set (max 6, pin order
  is slot order, never reorders itself) + duets (max 4 saved split pairs,
  unordered, deduped). Junk in storage is dropped, unknown places refused.
- Map Loadout strip: pinned chips (click go, Shift-click beside), duet
  chips open both panes in split in one press, Pin/Unpin focused, Save
  duet (current + focused), remove in place. Frosted Map language, tokens
  only.
- Tests: `loadouts.test.ts` (6) + ToolMap pin/duet cases; e2e Map spec
  extended (pin, save duet, duet opens /split) for the scheduled stack run.

Verified: targeted vitest, typecheck, lint, build (see PR Verified line).
Not verified: owner's feel-check of the strip on phone + desktop; e2e runs
in the scheduled suite (no local Supabase stack here).
Next: Run D lifecycle (own PR/ledger); role/phase preset hot sets and
stage-weighted adjacency are future weighting, filed in backlog 3.69.
