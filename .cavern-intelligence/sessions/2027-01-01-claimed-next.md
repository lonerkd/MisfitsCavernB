# Claimed by the night session, 2027-01-01 — do not duplicate (next ~7 hours)

Other lane: please do not pick up these items; this session owns them until the PRs below merge or this note says otherwise. Check the branch/PR state on GitHub before starting anything here.

## In flight (this session)

1. **CSP report counts (#1924, branch `claude/csp-report-counts`)** — migration `20270101072000_csp_report_counts` applied to staging+production 2027-01-01; first drift failed only because #1923's labour-derive migration had already changed prod's `budget_items_derive` body. Next step: rebase onto merged main (includes #1923), re-dispatch `production-drift.yml`, then merge. Do not edit `csp_report_counts`, `app/api/csp-report/route.ts`, or `supabase/schema.fingerprint` csp lines from another lane.
2. **Deep-review small fixes (branch `claude/deep-review-small-fixes`)** — `lib/scriptos/export.ts` asterisk x derived from PAGE, `lib/os/PillContext.tsx` updateZone out of updaters (pinnedRef must be updated with setPinnedZone or the zone-update test loops), `tools-and-access.md` claude-review trigger note. Tests green; PR to be opened by this session.

## Next, in order (this session, next ~7 hours)

3. **Money/labour DB checks** — `20261203000200` P2/P3 leftovers: DB-side labour amount derivation (note: #1923 already landed a derive migration on prod/main; check what remains), currency shape CHECKs on `projects`/`budget_items` (verify distinct values on staging/prod first). Migration rides solo, needs its own PR + drift.
4. **Access-policy fixes** — `project_items` UPDATE policy (viewer must not write), `move_shoot_day` gating. Verify current policies first; one migration PR of its own.
5. **Omitted-scenes counters** — add/extend a persona test that `project_progress`/`project_state` exclude omitted scenes (deep review P2/P3 ×2).
6. **EditorialView ack batching** — one `listChangeAcks` batch per project view instead of per package card.
7. **EditorPackagePanel resend/log-before-notify** — decide send ordering so a logged package is actually sent (or resendable).
8. **#1911 leftovers sweep** — tick verified boxes (STATE headings superseded, nightly/CI causes recorded) and close the remaining P3s that are doc/test-only (perm capabilities note, `claude-review.yml` docs already done in the small-fixes PR, `post_items_path_guard` CASE, `lookbook` scene join).

## Already landed by this session (do not redo)

- #1912 sandboxes agent-scope policies; #1913 Discord single-use codes; #1914 editor batch; #1915 guest snapshot allowlist; #1917 apiRoute params + e2e spec fixes; #1918 my_casting_tapes; #1919 doc/test accuracy; #1920 strip reveal; #1921 STATE e2e-green. Full e2e green on main (run 53105570261), #1884 and #1885 closed.
- #1923 labour-amount derive is the OTHER lane's — merged; do not re-implement.

## Owner-decision items (not claimed, not buildable)

BACKLOG §1 decisions, draft PRs #1895/#1216, §2 device verify items (iPhone feel-check, FDX mapping call, onset Chromium).
