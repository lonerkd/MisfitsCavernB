# Provenance: where a thing came from, and where it went (G0 verdict: PARTIAL)

"Provenance" and every name below that is not already on screen is a **proposal**, not an approved label.

## What exists (checked on `main` at 43cfddb8)

| Edge | Stored in | Shown |
|---|---|---|
| Thing → board branched from it | `mood_boards.origin_entity_id` (`20261219081500_board_canvas_and_tangents.sql`) | on the board ("branched from", `BoardsPanel.tsx`) and, from this slice, on the thing's card (`BranchedBoards.tsx`) |
| Board → board | `mood_boards.parent_board_id`, `folded_at` | the board's trail (`BoardsPanel.tsx`) |
| Script → script | `scripts.branch_of` | "A branch of" (`ScriptBranches.tsx`) |
| Cut → cut | `post_cuts.parent_cut_id` | "from Rough v2" (`lib/studio/cuts.ts` `lineageLabel`) |
| Reference → its outside source | text in `media.notes` (`lib/references/films.ts` `stillNotes`, `open-sources.ts`) | wherever the notes show; not a field |
| Thing ↔ thing | `links` (`kind` "about", "mentions", or "reference" from a script to an ad reference; who and when) | the card's connected lists. **An association, not an origin: it must never be shown as "came from".** |

## What is absent
No record says that a jotted spark became a reference, a reference fed a concept, or a concept became a piece of craft. "Spark" is a
lifecycle stage (`lib/os/lifecycle.ts`), not a thing. `intake_items` has no pointer to what an item turned into. Nothing here can be
derived after the fact without guessing, so nothing should be drawn as if it were known.

## Gates (nothing below is built)
- **P1, owner: what counts as "came from".** Proposed: only a press that makes one thing from another writes it (branch, promote,
  "use this as"), never a link and never a guess or an auto-draft.
- **P2, owner: the names.** Proposed: "Came from" and "Went into"; no screen called "Provenance".
- **P3, migration (after P1):** a `links.kind = 'from'` row, written by those presses, with a persona test (crew see only what they can
  see; an outsider nothing). Outside sources get `media.source_name` / `source_url` in place of notes text.
- **P4, view (after P2 and P3):** the card grows "Came from" above "Went into", whole-row presses, no graph picture.
