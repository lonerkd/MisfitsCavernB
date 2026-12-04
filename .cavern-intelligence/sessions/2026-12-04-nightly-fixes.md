# Nightly e2e fixes — Dec 4, 2026

The Dec 3 nightly ("E2E (scheduled)", run 47269361189, main @ 22:49 CST)
failed four journeys. Three are fixed here; each traces to the Dec 3
brain/money merges, not to the specs:

1. **readiness** — B3 (#907) moved ReadinessView onto the shared needs
   read, whose breakdown detail read "2 scenes not broken down"; the
   readiness journey (and the surface's own imperative voice: "Cast SAM")
   expects "Break down 2 scenes". The need's detail is imperative again,
   pinned in needs.test.ts.
2. **accessibility** — the hub cavern doors (B3) carried an aria-label
   ("Scenes: Flowing") that does not contain the link's visible text —
   axe `label-content-name-mismatch`, serious. The label is gone; the
   accessible name is the room's own content. Door tests now query by
   that content.
3. **budget-fringes** — LabourSection (#907) labelled its section
   "Labour: rates by days"; getByLabel('Days') substring-matched it
   alongside the per-diem Days field (strict-mode violation). The
   section is labelled "Labour".

Not fixed here: **island-call** (the island's "In voice" activity never
appeared after leaving the Lounge). No code cause identified yet and the
spec cannot be reproduced without the local stack; it stays on #731 for
the next nightly to judge — if it repeats, it gets its own investigation.

Flaky-but-passed on retry, no action: island-projects-keys (the #890
caps fix holds end-to-end), global-chords.
