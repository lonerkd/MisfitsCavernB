# 2026-12-05 — candidates side by side, pins that land in the same place, a lighter write layer

**Wishlist leftovers (BACKLOG 4.15, 4.5) and a ScriptOS speed gap.**

- **Casting: compare candidates side by side** (`components/studio/CandidateCompare.tsx`). On a role with two or more
  candidates each card has a Compare tick (at most three); *Compare N* opens a panel with a column each: every photo at
  4:5, the reel playing inline where `videoEmbed` knows the host (YouTube, Vimeo, Drive), else the link, the note and the
  status. Read-only: decisions stay on the cards. A removed candidate leaves the comparison.
- **Mood boards: a pin lands on the same spot on the shared link.** A pin's x/y is a percentage of the whole card. The
  shared page (`app/(public)/b/[token]/page.tsx`) now lays every media card out as the Studio and the print do: a 4:3
  visual (image cropped to cover, or the link inside it) over a one-line caption, "Untitled" when there is no title.
  Before, a link card was a short row and a card without a title had no caption, so the pins drifted.
- **Mood boards: a board made private drops out for a member who has it open.** Realtime does not deliver the update once
  row security hides the row, so a refused write in `BoardsPanel` now re-reads boards, items and pins (they already
  re-read when the tab comes back into view).
- **Write view on a long script:** the highlight layer's line text is a memoised `LineText` (a keystroke rebuilds the
  spans of the line that changed, not of every line), and margin notes are indexed by line once per render instead of a
  filter per line. (The preview's pages were already memoised and use `content-visibility`, #959.)

The ScriptOS gaps noted at the start of the wishlist work (a screenplay picker, the template button passing its text as
the project, a long preview, undo) were already on `main` from #959 and the Studio undo PRs.

Not done: the expiry computed in the database (4.5 (3), needs an RPC), a crew-only pin, dragging a pin.
