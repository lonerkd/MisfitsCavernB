# Sweep 2026-12-04 00:54 CST — STATE sync

**What this run found:** four more merges by the owner since the 00:10 run — #921 (fix(sound) Sound frost, squash `1e4ff75`), #923 (fix(brief) move-card Answer inline, squash `3edb1e8`), #924 (fix(hub) whole DeptWindow card is the button, squash `1658b22`) and #926 (fix(nightly) the 20th-run fixes for 3 of 4 specs, squash `4309273`, merged 07:05 UTC). HEAD is now `4309273`. Two new PRs opened: #929 (feat(guides) WF-1, head `7884c52`, risk/high). Open queue now FIVE (#920, #925, #927, #928, #929).

**✅ #926 MERGED by the owner** (fix(nightly): readiness wording, cavern door names, labour label; squash `4309273`; checks/gate/GitGuardian green on final head `35864ed`, mobile-audit in progress at merge — not a required check).

**✅ Main CI GREEN on `1658b22`** (CI run 47284672511, push, Dec 4 06:52 UTC: checks/database/sbom/history/changes success; Supabase Preview failure = standing; secret scan 47284672484 + SBOM 47284672400 success). Main CI on `4309273` in progress at sync time (checks/database in progress; sbom/history/changes success).

**🔴 DRIFT RED — with new evidence:** push run 47278145665 on `79241c5` (Dec 4 06:01 UTC) failed; its job log was read this run — the diff listed ONLY `brain_decisions` objects as missing (table, columns, constraints, 4 policies, RLS, touch trigger), so `20261203000200` was already in production at that moment and only `20261203000300` was behind. The #925 session reports `brain_decisions` now applied to production and staging and verified in both (PR body, Dec 4); the next schedule drift run (due Dec 4 06:17 UTC, scattered, not yet fired) is the confirmation. Item 2 now records both migrations with that evidence.

**🔴 Nightly e2e 20th failure unchanged** — run 47269361189 still latest; 4 specs; diagnosis on #731 (comment 7402029220). #926 fixes 3 of the 4 and is merged; island-call stays on #731 for the next nightly.

**🔴 Nightly review still DOWN** — 47075420176 still latest; #868 open, 2 comments, unchanged; token check CLOSED per Peter Dec 3 — track only.

**🔴 NEW: #929 CI + GATE RED** (head `7884c52`, risk/high): CI checks job failed at step 9 `git diff --exit-code -- .cavern-intelligence/bible/inventory.md` (generated bible inventory stale — fix is `npm run bible` + commit); gate failed `lint-baseline-shrinks` (the PR grew the eslint-suppressions baseline — fix with design tokens, never re-suppress). Owning session's call; the sweep does not patch another session's in-flight PR.

**🔴 #928 CI RED resolved on a new head** — first head `4406b3a` failed exactly 1 test (`components/audio/sound-frost.test.ts`, S-D7 frost token, 1 failed / 4398 passed); new head `0e720e4` is CI + gate green, mobile-audit in progress.

**⚠️ #920 still CONFLICTED** — new head `66a10b8` (pushed 06:57 UTC), mergeable `dirty`; sole overlap is the generated bible inventory; CI has not run on the new head yet (~12 min after push at last check). Its own checks were all green on the old head.

**⚠️ Vercel free daily deploy limit hit again** — preview deploys failed for #921, #927, #928 and #920 (Dec 3 23:57 – Dec 4 00:58 CST, `api-deployments-free-per-day`, >100). No code fix — wait for reset.

**GitGuardian incident 42680111** no longer flags any open PR (#923/#924 merged; #925/#927/#928/#929 heads all pass GitGuardian). The incident itself is still open in GitGuardian, undismissed — nothing open is blocked by it.

**STATE.md sync in this PR:** handoff now records HEAD `4309273`, #905–#926 merged, main CI green on `1658b22`, drift red with the diff evidence, e2e 20th failed + #926 merged, queue five. Item 2 now names `20261203000200` + `20261203000300` with the apply evidence. Known-issues bullets updated for drift, e2e, Vercel and mobile-audit. BACKLOG `7db783fe…` (23,709 bytes), backlog-detail `b9655ed6…` (197,456 bytes), `.perch/mcp.json` `7a03977e…` — all unchanged. Migrations on main: 181 files, newest `20261203000300_brain_decisions.sql`.

**Observation only:** more issue_comment-triggered Claude review runs on main completed with no review recorded on any open PR — same pattern, no action; one more Claude review `startup_failure` on each new branch head — pull_request_target startup failure, not a required check, same pattern. Copilot COMMENTED on #927 (changes recommended — selector also changes desktop dock padding) and #928 (changes recommended — shared island paint duplicated, frost override bypasses reduced-transparency) — signal only, owning sessions' to weigh.

Gmail triage: newest mail Dec 4 00:58 CST (Claude review `startup_failure` on #920's new head `66a10b8` + Vercel deploy-failed comment on #920 — the limit, above); 00:51 CI failure on #928 (real, the sound-frost test above); 00:49 Copilot changes-recommended on #928; 00:47 risk/medium on #928 + Vercel deploy-failed on #928; 00:45 risk/medium on #927 + Vercel deploy-failed on #927; no new drift/nightly failure mail; no new GitGuardian mail.
