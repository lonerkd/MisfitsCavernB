# Sweep 2026-11-28 12:54 CST — STATE sync follow-up (#835 database flake, 4th occurrence)

Hourly sweep, second sync this run. HEAD `b3e74743` (#852 merged). Main CI on
`b3e74743` in progress at run end (checks/database in progress; secret scan +
SBOM success; Supabase Preview failure = standing).

## What this PR does

- Syncs Resume-here item 1 to the new HEAD `b3e74743` (#852 merged; main CI
  in progress) and records #835's `database` job failure on its rebased head
  `4398bc4e`.
- Adds a Known-issues bullet for the port-54322 `database` flake (4th
  occurrence), so the signature is on record instead of re-derived each run.

## Findings recorded (no code change)

- **🔴 #835 `database` job FAILED on the rebased head `4398bc4e`** (CI run
  46178371907, job 141082165217, 12:55 CST). Log read: `supabase db start`
  failed twice to bind host port 54322 ('address already in use') — the
  exact signature of the flakes on `3476f6ec` (run 46139639040), `859eb7a8`
  and `815dbd82`. Runner-environment flake, not a code failure: the `checks`
  job passed on the same head, and the same code passed `database` on the
  previous head `1efd7410`. The sweep token cannot re-run failed jobs (no
  Actions write — 404, established Nov 27); the re-run needs the GitHub UI.
  No code fix is warranted — external cause, recorded once.
- **Mobile-audit on `4398bc4e` still in progress** at run end (run
  46178371946). **#831** green, re-verified; **#784** PAUSED.

## Verification

Prose-only change; built through the Git data API (no local git/npm —
worktree git/npm tripped an execution-risk check on the last twenty-six
runs). The PR's own CI is the verification.
