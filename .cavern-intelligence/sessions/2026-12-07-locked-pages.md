# 2026-12-07 — Locked pages and A/B pages in the script PDF (paginator slice 2)

`lib/scriptos/locked-pages.ts`: the current script and the latest revision snapshot are each paginated; lines are matched by a diff; each current page takes the locked page most of its lines came from, a page that would repeat a number becomes 12A, 12B, and a locked page with no surviving line is listed OMITTED (`pageSlots` puts the stub where it was). `exportScriptAsPdf` uses it when the script's scene numbers are locked and a revision exists; otherwise plain 1, 2, 3.

Verified: typecheck, `lib/scriptos` tests (new `locked-pages.test.ts`: unchanged, spill to a lettered page, omitted, slot order). Not verified: a real PDF eyeballed.
Left: the revisions are read from the browser cache (`getRevisions`), so a lock made on another device has no page reference here.
