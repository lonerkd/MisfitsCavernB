# 2026-12-12 — A companion format's approval gate asks for its own work

**What:** the gate on a companion format (a Feature with an Advertising pack, say) was passed by approving the feature's script, because `internal.approval_pending` counted every sent script in the project. Migration `20261212000400_companion_gate_own_work.sql` adds `internal.approval_pending_for(project, pack, is_main, claimed)` and rewrites the body of `internal.projects_approval_gate()` (same name, signature and grants) so each gated pack is asked about its own work:

- Advertising and Copywriting: their deliverables (as `approval_pending` already read them).
- Any other pack: the scripts whose `scripts.format` is the pack's `script_format`.
- The main format also keeps every script no companion claims, so a project with no companions is gated exactly as before.

A companion's refusal names it ("The client has not approved the Advertising work yet"); the main format's keeps "this yet".

**Decided (owner left the call to Claude, 2026-12-12):** approval is of each pack's own work. Not built: an approval that only counts if given after the project reached the phase before the gate. There is no phase history to read, and the gate already reads each script's latest sent version, so new work sent for review asks again.

**Verified:** `tests/integration/approval-gates.test.ts` against the local stack, 18 tests passed, with two new companion cases (the feature's approved script does not pass Advertising's gate; a companion's unapproved podcast script does not hold back the main gate, and counts again once the companion is removed). Fingerprint: the new function, its grant, and the gate's new body hash.

**Owner:** paste `20261212000400` into the SQL editor (production, then staging) after merge, then the drift check.

`lib/review/versions.ts` `approvalBlocker` is not used by any screen (the phase move shows the database's message); its comment now says it reads one pack's versions.
