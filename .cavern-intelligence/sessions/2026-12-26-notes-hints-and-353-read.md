# 2026-12-26 — 3.54 audit (Notes projects), 3.53 read again

- 3.54: the island and the hub name no phase of their own; the two places that did were `ToolGuidance` and `BriefHints`, which read the current phase's brief even where the format has no phases (Notes). Both now read none when `progress.phased` is false (test in `ToolGuidance.test.tsx`).
- 3.53: the casting-tape notice already carries its project (`20261225110000`), and nothing writes an audition-day notice, so no `project_id` migration is needed. The send-time worker is specified in the backlog (what, to whom, how a double send is prevented) and not written.
