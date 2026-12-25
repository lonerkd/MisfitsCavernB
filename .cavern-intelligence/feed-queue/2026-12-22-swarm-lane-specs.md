# Swarm lane specs, 2026-12-22 (harvested from local Claude Code transcripts)

Source: the opening user message of each Dec 22 swarm session on 48GBDEMON (`~/.claude/projects/c--Users-kings-Desktop-MisfitsCavernB/<id>.jsonl`, sent 2026-12-22 20:55–21:03 UTC). Verbatim; transcripts untouched. Related: `2026-12-20-lane-assignments.md`, `2026-12-25-lane-prompt-format.md`.

## Lane A — PR finish

Session 352c393e, 2026-12-22T20:55:59.438Z

> SWARM LANE A — PR FINISH (local 48GBDEMON, Sonnet 5.6 Low). Read .cavern-intelligence STATE/BACKLOG/RULES first. Verify on GitHub (claims can confabulate): open PRs #1367 Studio saved views, #1366 docs truth pass, Dependabot #1376/#1377, draft #1216 (owner-gated secret — DO NOT TOUCH). Use an isolated git worktree/branch; never clobber other lanes' work in the shared checkout. Finish #1366 and #1367 whole: rebase if needed, run gates/tests/lint (baseline only shrinks), fix failures, session note per PR, honest Verified line, merge via API path when gate green. Then assess #1376/#1377 and merge only if green and safe. No destructive live-data/auth changes, no Supabase secret changes, usage credits are OFF — do not enable. When done, take the next unclaimed BACKLOG slice in this lane and keep going; report PR numbers merged/open with evidence.

## Lane B — Brain

Session 071aa80c, 2026-12-22T20:56:09.129Z

> SWARM LANE B — BRAIN next slice (local 48GBDEMON, Sonnet 5.6 Low). Read .cavern-intelligence STATE/BACKLOG/RULES first; verify open PRs on GitHub, do not duplicate claimed work (#1366/#1367 are Lane A; draft #1216 owner-gated secret DO NOT TOUCH). Use isolated git worktree/branch, never clobber other lanes in shared checkout. Claim and finish the next specced Brain slice whole, verified live: tests for new components, lint baseline only shrinks, session note in PR, honest Verified line, merge via API path when gate green. No destructive live-data/auth, no Supabase secret changes, usage credits OFF do not enable. Then take next unclaimed Brain/BACKLOG slice and keep going.

## Lane C — Studio

Session 13225a63, 2026-12-22T20:56:20.746Z

> SWARM LANE C — STUDIO. Objective: finish the next unclaimed Studio slice after #1367 (saved views, owned by Lane A — do not duplicate). Context first: .cavern-intelligence STATE/BACKLOG/RULES + Studio code + open PRs on GitHub (verify, claims can confabulate; draft #1216 owner-gated secret DO NOT TOUCH). Scope: Studio-owned files only, isolated git worktree/branch, never clobber other lanes in shared checkout; no destructive live-data/auth, no Supabase secret changes, usage credits OFF. Acceptance: whole slice working live, not a stub. Verification: unit tests for new components, relevant e2e/live check, lint baseline only shrinks. Merge gate: session note in PR, honest Verified line stating exactly what was/was not verified, merge via API path only when gate green. Stop/report format: PR #, files changed, test results, blockers, next slice claimed. Then take next unclaimed Studio/BACKLOG slice and continue.

## Lane D — Editor/Island

Session 7f06d2bf, 2026-12-22T20:56:40.641Z

> SWARM LANE D — EDITOR/ISLAND. Objective: finish the next unclaimed editor/island remaining slice. Context first: .cavern-intelligence STATE/BACKLOG/RULES + editor/island code + open PRs on GitHub (verify; #1366/#1367 Lane A, Brain Lane B, Studio Lane C — no duplication; draft #1216 DO NOT TOUCH). Scope: editor/island-owned files only, isolated worktree/branch, no destructive live-data/auth, no Supabase secrets, credits OFF. Acceptance: whole slice working live. Verification: tests for new components, e2e/live check, lint baseline only shrinks. Merge gate: session note, honest Verified line, merge via API only when green. Report: PR #, files, test results, blockers, next slice. Then continue to next unclaimed editor/island slice.

## Lane E — Jobs/Admin/Game

Session 13cd8ebd, 2026-12-22T20:56:50.057Z

> SWARM LANE E — JOBS/ADMIN/GAME. Objective: finish the next unclaimed Jobs/Admin/Game remaining slice (pick one area, own its files). Context first: .cavern-intelligence STATE/BACKLOG/RULES + relevant code + open PRs on GitHub (verify; Lanes A-D own PR-finish/Brain/Studio/editor-island — no duplication; draft #1216 DO NOT TOUCH). Scope: isolated worktree/branch, no destructive live-data/auth, no Supabase secrets, credits OFF. Acceptance: whole slice working live. Verification: tests for new components, e2e/live check, lint baseline only shrinks. Merge gate: session note, honest Verified line, merge via API only when green. Report: PR #, files, test results, blockers, next slice. Then continue to next unclaimed slice in this lane.

## Lane F — E2E/test hardening

Session bcd01280, 2026-12-22T20:57:08.133Z

> SWARM LANE F — E2E/TEST HARDENING. Objective: highest-value unclaimed e2e/test hardening slice. Context first: .cavern-intelligence STATE/BACKLOG/RULES + existing tests/e2e config + open PRs on GitHub (verify; Lanes A-E own PR-finish/Brain/Studio/editor-island/Jobs-Admin-Game — test files only, no product-code duplication; draft #1216 DO NOT TOUCH). Scope: isolated worktree/branch, no destructive live-data/auth, no Supabase secrets, credits OFF. Acceptance: new/strengthened tests pass reliably, flaky paths fixed or quarantined with evidence. Verification: run affected suites, lint baseline only shrinks. Merge gate: session note, honest Verified line, merge via API only when green. Report: PR #, files, test results (counts), blockers, next slice. Then continue to next hardening slice.

## Lane G — Security/Infra

Session 19521a48, 2026-12-22T21:03:03.104Z

> Swarm Lane G Security/Infra
> 
> ROLE: Principal security engineer, adversarial audit of Misfits Cavern production since custom domain launch: constant bot traffic + DDoS attempts, past key leaks, public repo lonerkd/MisfitsCavernB. Objective: exhaustive, evidence-backed assurance across Supabase, Vercel, GitHub, Cloudflare, Resend, and every API route — find and fix every quantifiable flaw, prove each control with a test or live check, report residual risk honestly (no unproven 100% claims). Usage credits OFF, do not enable; no Duet.
> 
> READ FIRST: .cavern-intelligence RULES/STATE/BACKLOG security sections, recent session notes, open CodeQL alerts (#37 SSRF links, #18 MD5 gravatar, #15 DOM HTML script-editor), draft #1216 context (do not edit its secret), peter-taps note owner-gated items (leaked service-role key rotation, drift-check password, Vercel re-auth, auth/leaked-password toggles).
> 
> AUDIT CHECKLIST, each PASS/FAIL with evidence:
> 1. Secrets: full repo + git history secret scan, public-repo exposure, .env handling, client bundle leak check (no service-role/server keys in NEXT_PUBLIC or shipped JS), leaked-key rotation status, GitHub secret scanning + push protection on, Dependabot #1376/#1377 security relevance.
> 2. Supabase: RLS enabled + policies correct on every table (test as anon + authenticated non-owner), auth config (leaked-password protection, email confirm, redirect URLs locked to misfitscavern.com), storage bucket policies, service-role usage server-only, migration drift prod vs staging.
> 3. API routes: every app/api route — auth, authorization/ownership, input validation, rate limiting, SSRF, error leakage, CORS. Enumerate in a table; no route unexamined.
> 4. Vercel/Cloudflare/domain: security headers + CSP stage, Cloudflare bot/DDoS/WAF/rate-limit rules actually active on misfitscavern.com (verify live headers + config where accessible), DNS, TLS, preview protection, env var scoping prod vs preview.
> 5. Resend/email: SPF/DKIM/DMARC, API key scope, webhook signature verification, abuse/rate limits on send paths (call-sheet reminders).
> 6. App layer: XSS sinks (dangerouslySetInnerHTML inventory), CSRF, open redirects, upload validation, npm audit, CodeQL 3 alerts disposition with proof.
> 7. Abuse/bot: signup/login rate limits, captcha/Turnstile need, scraping surface, cost-attack vectors (AI/API endpoints especially).
> 
> FIX RULES: Fix code-fixable items via PRs (isolated worktree/branch, own files; do not touch other lanes' feature files — Lanes A-F run in parallel; flag security fixes to shared files). Tests per fix, lint baseline only shrinks, session note, honest Verified line with commands run, merge via API only when gate green. Owner-gated only (exact click steps, do not execute): key rotations, dashboard toggles, Cloudflare/Vercel settings requiring Peter, secret edits. No destructive live-data changes, no disabling auth/RLS to pass tests.
> 
> REPORT: table per domain (control, status, evidence, fix PR# or owner-tap), counts (routes audited, tables checked, secrets scanned), residual risks ranked, confidence statement tied to evidence coverage — proven vs owner-gated vs unprovable. Partial audit = not done; keep going until checklist complete.
