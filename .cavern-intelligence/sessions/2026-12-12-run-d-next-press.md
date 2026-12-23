# Run D D1 — Next Press (3.71) — 2026-12-12

Owner approved Run D + loadouts Dec 12 ("Okay on em"). Audit/spec:
LIFECYCLE-RUN-D.md (five direction systems stack unarbitrated; Development
too coarse where ideas live; signals nearly sufficient, no new tables).

- `lib/os/lifecycle.ts`: derived stage Spark→Release (furthest evidence,
  Prep needs ≥2 independent evidences, campaigns/visibility alone never
  release), next press from existing milestones in idea-first ladders,
  four tracks with count-backed evidence. Pure, deterministic, today injected.
- `components/progress/NextPress.tsx`: whole-card link, ladder in words,
  evidence/then/tracks; tokens only. Hub: NextPress takes NextCard's slot,
  NextCard moves below PhasePanel; Studio Overview above PhasePanel; both
  hidden when guidance is off. Board cards show stage beside phase.
- Tests: lifecycle (10), NextPress (2), board stageLabel; phases e2e extended.

Verified: targeted vitest, typecheck, eslint, build, sync-intel + bible
(see PR Verified line). Not verified: owner feel-check (Spark fresh project,
Shaping, Prep on a script project, phone ladder wrap); e2e in scheduled suite.
Next: D2 development ladder surfaces, in ledger order (backlog 3.71).
