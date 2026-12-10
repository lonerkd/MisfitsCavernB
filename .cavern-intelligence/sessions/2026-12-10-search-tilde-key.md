# 2026-12-10 — search moves to the ~ key

Owner request: search is the ~ button on the Caps Lock layer.

The physical backquote key (`KeyboardEvent.code === 'Backquote'`, shown as ~ whether shifted or not) now
means search/find on the deck: a page's own Find action when it has one, otherwise the suite-wide
command palette. The Find slot moved from E to ~ (`lib/island/slots.ts`), the deck, hints, tooltip,
shortcuts panel and docs all show ~, and E remains a silent alias — reserved for Find when a page has
one, and opening the palette when nothing else has claimed it. The old `/` deck key is gone.

The island coverage reference's conditional-key marker changed from `~` to `≈` so it cannot be confused
with the Find key itself, and the reference was regenerated.
