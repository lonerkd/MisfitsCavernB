# 2026-12-03 — Pool: Caps-layer race fix + Nov 26 spec-set backlog sync

Two changes pooled into one PR per RULES 9 (one push to open, refresh only at merge time).

## 1. fix(island): the Caps layer hears the deck's first key

Closes the standing STATE known issue behind `island-projects-keys` failing its
first e2e attempt and passing on retry (three straight nightly runs).

Root cause: `EcosystemTaskbar` registered its deck `keydown` handler inside a
passive effect gated on `kbActive` state, so the handler subscribed only after
the render that paints `data-island="caps"`. A key dispatched in that gap (the
e2e's `P`, or a fast human's) reached no handler.

Fix: Caps state is now also tracked synchronously in a ref
(`PillContext.kbActiveRef`, written during the dispatch itself, with
`capsLockOn(tracked, e)` falling back to the event's own modifier state), and
the deck handler is registered once on mount and gates inside itself. No e2e
spec changes, no sleeps, no weakened assertions.

Tests: `lib/os/pill-caps.test.tsx` (5) and
`components/island/caps-engagement.test.ts` (3, including a negative pin that
the conditional subscription stays gone). Wider island/os/shell suites green
at build time; full suite re-verified on the pooled tree before push.

## 2. docs(intel): BACKLOG 3.58 — the Nov 26 spec set, synced

The Nov 26 spec set (Jobs J2–J4, Sound S2–S4, game G4, the design kit, Admin
A0–A4, Production P0–P4, project brain, Portfolio D1–D3, brief/guide slices
1–5, scale S3/S4, loader LD3, island IP4) lived only in workspace spec files,
invisible to other sessions. It is now recorded as BACKLOG 3.58 with the
already-built slices marked not open, and IP3 / caps-layer expansion
cross-referenced to 4.1 instead of duplicated. Detail in
`sessions/2026-12-03-backlog-sync-nov26-specs.md`.

## Alongside (not in this PR)

- Jobs J2's data step rides solo as PR #887 (migration
  `20261203000100_jobs_rate_type_daily`); the app-side J2 slice follows it.
- PR #879 (Dependabot vitest) was refreshed onto current main so its database
  check re-runs — its earlier failure was the port-54322 runner flake
  (log-verified), not a code failure.
