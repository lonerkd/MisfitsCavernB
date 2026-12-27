# 2026-12-27 — Sandboxes, part two (BACKLOG 3.88 slice 11b)

**What:** migration `20261228000700_sandboxes_submit`.

- `sandbox_submit(sandbox, mode, source)`: `review` sends it to the people who shape the project; `apply` writes it now. A person applies under their own row security; an agent only with `direct` grants on every touched table and no delete (else `needs_review`).
- `sandbox_decide(sandbox, apply | reject, note)`: a person who shapes the project, while it is in review; apply writes as the reviewer.
- The check (`internal.sandbox_check`) compares each change with its row's latest event: `gone`, `stale_base`, `changed` (with the columns), or `merged` when the row moved only in other columns. A conflict, a refused row or a duplicate writes nothing; the conflict carries base, current (read under the caller's row security) and yours.
- An insert takes a new id (people cannot write `project_items.id`); the receipt maps each change to its row.
- Part one's review items: an advisory lock on open, the sandbox row locked on stage, submit and decide, `base` bounded to an object of the patched columns, the earliest version kept when updates fold, a version the row never reached refused (`bad_version`), a revoked or expired agent refused, a deadlock reported as `busy`.
- Signed-in callers hold no USAGE on `internal`, so the invoker functions reach thin definer wrappers in a new schema `sandbox_rt` (not exposed by the API). `supabase/fingerprint.sql` now covers it.

**Review:** a fresh reviewer found one blocking fault (the invoker functions could not reach `internal`) and four should-fix items (no lock on submit or decide, a person could not submit their agent's sandbox yet `mark` refused it, an unbounded `base_event`, lock order); all fixed as above.

**Next:** rebase, jsonb three-way merge, script proposals, links to staged items (backlog 3.88).

A second fresh review found nothing blocking; four of its points went in before the first apply: unstage and abandon lock the sandbox and re-check its state (an abandon racing a submit no longer overwrites `merged`), the apply loop deletes only on a `delete` change, an agent's writes are logged as the API whatever source it passes, and restaging a conflicted change replaces it whole so it can apply. Left as noted: `sandbox_rt.apply` and `mark` are callable directly by SQL but not through the API (PostgREST exposes `public` and `graphql_public` only); a deadlock while `check` takes its locks surfaces as a raw `40P01`.
