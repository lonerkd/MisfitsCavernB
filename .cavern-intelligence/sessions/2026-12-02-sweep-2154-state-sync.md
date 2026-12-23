# Session - 2026-12-02: STATE sync after the outage (first sweep back)

First sweep since Nov 28 16:54 CST — the usage-limit outage stopped the hourly runs; the limit reset Dec 2 20:54 CST and this run resumes the board.

What changed while dark: #831 and #784 merged (owner, Nov 29–30); #862–#878 merged (e2e fixes, batch-4 suites); HEAD is now `40e80c5` (Nov 30). Main CI green on it (run 46389712018). Drift green on the schedule runs Nov 30 (46494758107) and Dec 2 (46797803909). Migration line: production matches main through `20261130000100` (newest file, 178 files); staging is still recorded through `20261127000800` — the Nov 29–30 set's staging apply is not verified by this sweep, so the line keeps the split form. #849 closed, superseded by #868 (the current nightly-review issue). Open queue is now the two dependabot PRs (#879 vitest, #880 minor-and-patch group) — green on CI but risk/high, so they need a Claude-session review.

Nightly e2e: 26 (Nov 28) → 20 (Nov 29) → 4 (Nov 30) → 7 (Dec 1) → 2 (Dec 2, run 47025436810). The two left are crew-craft (stale spec, fixed by #881 from the e2e-crew's branch) and location-rename (strict-mode locator, fixed by #882 from this sweep). Diagnosis posted on #731.

Nightly review is DOWN: the Claude Code action fails with `is_error:true` right after init on Nov 30 (run 46506553504) and Dec 2 (run 46813372779). The workflow is unchanged since Nov 26 and the input gathers fine, so the cause sits with the owner's `CLAUDE_CODE_OAUTH_TOKEN` (or the Claude side), not the repo. Owner to check; the sweep cannot rotate tokens.

Also in this run: the e2e "Tell someone" step posted only the part-1 comment for the Dec 1 run though all five shards failed, and only the part-1 comment for the Nov 30 14:29 run though three shards failed — the notify step intermittently under-posts (its own logs for Dec 1 do not show the step on the other shards). No fix attempted: the step's own error is not in the logs this sweep read, and #731 stays open either way.
