# Session - 2026-12-26: the development counts join project_state (BACKLOG 3.63 slice 1)

`readSignals` asked `project_state` once and then seven more times: mood boards, the world's entries, pitch boards (two reads), open job posts, casting candidates and campaigns. They are the same counts, so migration `20261228000100_project_state_development` (CREATE OR REPLACE, additive, still SECURITY INVOKER, same grants) returns them under `development`. The client (`lib/os/facts.ts`, `lib/supabase/progress.ts`) uses them and falls back to the seven reads against a server without the key.

**Request counts** (a project page's signals read): before 8 (one state read plus seven), after 1. Home's project cards do not read signals, so Home is unchanged by this.

**Migration:** written and run on the local database only (the shared local stack is 11 migrations behind `main`; only this one function was replaced). **Not applied to production or staging**; apply after merge, then the drift check (`schema.fingerprint` carries the new body hash).

**Verified:** `tests/integration/project-state.test.ts` 7 of 7 against the local stack (keys, the development counts for owner and crew, an outsider still gets nothing); `lib/os` and `lib/supabase` unit tests; typecheck clean. Not looked at in a browser: no screen changed.

Also in this PR: three small calls for the Path added to the owner list (crew per role, demo post items, game and music readers), each with a recommendation.
