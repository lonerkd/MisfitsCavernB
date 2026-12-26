# Session - 2026-12-26: the theme scan skips a tool the project does not offer (BACKLOG 3.35)

The editor's Breakdown section is a project tool (`tools.breakdown`, from the project's format): in CI's demo project it is not offered, so the state could never open and the run failed. A state may now return a reason instead of opening; the scan prints "skipped (this project does not offer the tool)" and moves on, without counting it a failure. Only the Breakdown state uses it; every other state still fails loudly if it cannot open. The drawer is still scanned wherever the project offers it (a local demo with a film project does).

**Verified:** `node --check`; this PR's mobile-audit run (not a required check).
