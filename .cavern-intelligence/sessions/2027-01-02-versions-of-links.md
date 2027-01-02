# 2027-01-02 — A version of a thing keeps its links (3.80 H)

**What shipped.** `20270102100000_item_versions_links`: `internal.item_versions_prepare` (the invoker trigger that is the only writer of a version's number and snapshot) now adds `links` to a thing's `snapshot_data`: for each link the thing has, its direction (`to` / `from`), the link's kind, and the other thing's kind and label, never an id, at most 100, in a fixed order. Nothing else in the function changes; no table, column or policy is added and nothing is dropped. Versions kept before this hold no links, and a thing with none keeps no key.

**Access.** The trigger is invoker, so the links and things the saver can read are the links a version can hold; `item_versions`' own read policy decides who reads it. A guest's review link never shows them: `internal.guest_thing_view` allowlists its keys and `links` is not one. Persona test (`tests/integration/versions-anything.test.ts`): Sam saves and the links are there without ids, a later unlink does not change the earlier version, Jordan (crew) reads them, Riley neither saves nor reads, and a `get_review` for a sent version carries neither the linked label nor the kind.

**Reader.** `lib/review/compare.ts` reads the links safely, says each in words (`Linked to Scene: Opening`, `Linked from Character: Mira (inspired by)`), and `thingChanges` reports links added and `No longer linked to …`. The Review panel's "What this version holds" lists them; the client page does not.

**Verified:** unit tests (`lib/review`, 30), typecheck, lint; the migration was dry-run on the local stack inside a transaction that was rolled back (links held without ids, an unlink left the first version alone, Riley saw none and was refused), which also gave the function's body hash for `schema.fingerprint`. The integration file is not run locally (the local database is not migrated for it); CI's `database` job runs it. **Not verified:** a browser look at the Review panel (owner's ruling of 2027-01-01). **Not applied:** the lane that applies migrations does it.

**Decided.** The number is `20270102100000` (free on main and in every open PR when checked), not `090000`, which another lane may still hold.

**Left.** Approval gates for other kinds; a side-by-side of two board versions; restoring a version's links (a version restore would rewrite the link table: its own call).
