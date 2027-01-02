# 2027-01-02 — Bring up to date merges a thing's fields (3.88, slice 11's three-way merge)

**What shipped.** `20270102050000_sandbox_rebase_merge_fields`. When a draft's change clashes with the project only in
JSON object columns (today a thing's `fields`), Bring up to date merges them key by key against the value the draft read:
a key the draft changed takes the draft's value, a key the project changed keeps the project's, a key both changed to the
same value is fine. The merged object is staged again on the row's head through `public.sandbox_stage`, so the change
applies cleanly. A key both sides changed to different values stays a conflict, marked and returned as before. A plain
text column (a name) never merges. The route and the MCP tool return `merged`; the draft's toast says how many edits were
merged field by field.

`sandbox_rt.merge3(base, now, yours)` is a pure invoker function. The merge reads the current row as the caller, so row
security decides the values, and restages through the same public function a person restaging by hand uses: it adds no
power.

**Review** (RULES 11, the `code-review` skill at medium on the migration): two real findings fixed before applying it
anywhere. Each merged change is restaged on its own, inside its own exception block, so one that stage refuses (a cap,
a scope, a column no longer open) stays a conflict and the rest of the rebase still finishes; and a mark only an apply
can find (a duplicate, a refused value or row) is never folded away. Also fixed: `merge3` tells a missing key from a key
set to JSON null, and computes each column once. A crew persona test was added.

**Applied** 2027-01-02 under the owner's standing rule (drops and deletes nothing): staging, then production, from the
file as written; history at `20270102050000` on both; bodies match the fingerprint on both (`sandbox_rebase` 9d14d574…,
`sandbox_rt.merge3` 50ea6d5c…); `anon` executes neither.

**Verified:** see the PR's Verified line; `tests/integration/sandbox-rebase.test.ts` gains four tests (different keys
merge and apply both; the same key changed both ways stays a conflict and writes nothing; Jordan, crew, merges on a thing
they may edit and a cleared key is told from a null one; a text field never merges).
Not verified: a browser look (owner's ruling of 2027-01-01).

**Left.** Convergent edits beyond JSON objects (two drafts making the same text change).
