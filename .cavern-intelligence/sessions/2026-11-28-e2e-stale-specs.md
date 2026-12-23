# Session - 2026-11-28: six nightly specs written for screens that have since changed (#731)

Each was reproduced on its own against a local stack and compared with the page it saw. None needed an app change:

- `errors`: `/community` now redirects home, so the error is logged on `/`.
- `admin-actions`: the member's home heading is "What's new".
- `brief`: the panel is "Project brief", and the chosen genre shows in its summary line, not as a heading (#816).
- `view-as-role`: the spend section is in the Studio's Money view, so the spec goes back there after "Back to me".
- `guides`: a phase's steps are rendered once the phase is opened (#816).
- `fdx-export`: the menu says "Final Draft (.fdx)" (#776); the match is no longer case-sensitive.

**Verified:** those six spec files, 13 tests, all pass against a local stack and a production build.
