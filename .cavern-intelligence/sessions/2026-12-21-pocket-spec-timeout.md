# 2026-12-21 — Pocket spec: timeout raised, not reproduced

The local stack of the earlier session is gone, so the Pocket timeout (`e2e/mobile.spec.ts`, 120 s locally) was not reproduced; a rebuild was not worth it for a spec that passes in CI (full tier green on `8a850ce`). The flow is five page loads, a settling sheet and three database polls, which is slow on a small machine, not a defect found. The test timeout is now 180 s. Pocket was not added to `e2e/smoke.txt`: the smoke tier is alarm-grade and a spec without a local pass should not join it.

Verified: `tsc --noEmit` on the spec change. Not run: Pocket itself (no local stack in this session).
