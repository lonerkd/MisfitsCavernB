# 2027-01-02 — Bring a draft up to date (3.88, slice 11's rebase)

**What shipped.** `20270102031500_sandbox_rebase`: `public.sandbox_rebase(sandbox)`, an invoker function for the
sandbox's owner (from the same live agent) while it is open. It runs the same per-column check as a submit. A change
whose row moved only in columns it does not touch ("merged") has its read version moved forward to the row's head, so a
later submit sees it as clean; a real conflict (changed, gone, stale base, another project's row) is marked with the
read, current and staged values, read as the caller so row security decides what they see; an old conflict mark that the
check itself could find (changed, gone, stale base) goes back to staged once the change is clean again, while a mark only
an apply can find (duplicate, invalid, missing target, a refused row, busy) stays. Nothing reaches the project. The move itself is the definer helper
`internal.sandbox_rebase_moves` (through `sandbox_rt.rebase_moves`), which runs the check and moves only what the check
calls merged, so no caller can move a change past a conflict. Drops and deletes nothing.

`POST /api/v1/sandboxes/{sid}/rebase` (`rebaseSandbox`, scope `items.write`, metered one call, no project write) answers
`{ sandbox_id, state: 'open', moved, cleared, conflicts }`, values held back on row-scoped tables; the MCP tool
`cavern_sandbox_rebase` calls the same handler. The Drafts page has Bring up to date on an open draft of yours, with
a toast that says it moved, was already up to date, or how many changes clash.

**Decided.** The version clash with `20270102030000_document_versions` (merged on main while this was written) was
settled by renaming this file to `20270102031500`, before it was applied anywhere.

**Review** (RULES 11, the `code-review` skill at medium, after the first file was applied): the rebase cleared marks only an apply can find; it now keeps them (`20270102033000_sandbox_rebase_keep_marks`, two `CREATE OR REPLACE` bodies). The same file returns a `cleared` count, takes the sandbox's lock inside the definer helper too, and pushes the draft's expiry like a stage does. The route meters no project write (it writes none), and the MCP test names the new tool.

**Applied** 2027-01-02 under the owner's standing rule (both files drop and delete nothing): staging, then production, each from its file as written; histories at `20270102031500` and `20270102033000` on both; the function bodies match the fingerprint on both (`sandbox_rebase` 4aae2c3d…, `internal.sandbox_rebase_moves` 7e10b7e3…, `sandbox_rt.rebase_moves` aace5fcf…); `anon` executes none, `authenticated` executes `sandbox_rebase` and `sandbox_rt.rebase_moves` only. Production drift is run on the branch before merge.

**Verified:** see the PR's Verified line (unit, lint, build, the full integration suite, `sandbox-rebase`, 7 persona tests: Sam moves and applies, a real conflict is marked with values and writes nothing, an old mark clears, a check mark clears and is counted, an apply-only mark stays and the expiry moves, Jordan and
Riley get not found and a closed sandbox is refused, an agent rebases its own and not Sam's).

**Left.** The three-way merge of jsonb fields and convergent edits (slice 11's left list).
