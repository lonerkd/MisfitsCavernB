# 2027-01-02 — A draft's link may name a thing the same draft adds (3.88, slice 11's staged links)

**What shipped.** `20270102060000_sandbox_staged_links`. A staged insert still takes a new id when it is applied (its
staged row id is only the client's own key). Applying now keeps a map from each staged insert's key to the id its row
took, and a later change's uuid column that names that key takes the real id. So an agent or a person can stage two new
things and the link between them, or a new board and its cards, in one draft, and apply it in one go.

- **Order:** inserts that name no staged key apply first, then inserts that do, then updates and deletes, each group in
  staged order, so a link staged before its things still applies.
- **Which keys swap:** only a key that one insert in the sandbox uses and that names no row anywhere
  (`internal.sandbox_fresh_keys`, definer, through `sandbox_actor`). A key equal to a real row's id is never swapped,
  so a reference meant for that row stays on it.
- **Which values swap:** top-level uuid columns only (the table's own column types). An id inside JSON or an array, or in
  a text column, goes as staged. A key that names nothing leaves the link dangling, refused as `missing_target`, and the
  draft writes nothing.

**Review** (RULES 11, the `code-review` skill at medium on the migration before it was applied anywhere): the first
version swapped in staged order only, kept one map for every table, swapped a key equal to a real row's id, and swapped
text columns too. All four are fixed as above. Left as noted: ids inside JSON or arrays.

**Applied** — see the PR (staging, then production, under the owner's standing rule; drops and deletes nothing).

**Verified:** `tests/integration/sandbox-staged-links.test.ts` (6): two new things and their link; a card on a new board;
a dangling key refused as `missing_target` with nothing written; a link staged before its things; a key naming a real
row is not swapped; Jordan as crew, and Riley refused. The full integration suite on the local stack. Not verified: a
browser look (nothing on screen changes).
