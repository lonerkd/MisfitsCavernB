# 2026-12-24: Studio item 6, Paperwork on the shared blocks (3.75)

- **Asked for item 10 (settings on the shared parts) first:** no Studio settings screen was found. The only settings UI in the Studio is the breakdown's Categories & rates dialog, which already uses the shared `Modal`, `Input` and `Button`. Item 10 needs the screen named.
- **Built:** `PaperworkView` (also the Permits view): "Still needed" and each kind are a `Section` with a `RecordList` of `RecordCard`s, and the add form is an `InlineAdd` with a name. `RecordCard` gains `below`, what opens under the row inside the same card (a document's editor, its signature status).
- **What moves on screen:** each "Still needed" line is its own card with the reason under the title (it was one panel of one-line rows); section headings take the Studio's panel-title style; the add form's fields sit in the shared grid.
- **Kept:** the empty line stays plain text; an `EmptyState` needs an icon and grew the design census.
- **Spec:** `e2e/documents.spec.ts` gains a case for the add form (Paperwork and Permits) and the editor inside its card.
