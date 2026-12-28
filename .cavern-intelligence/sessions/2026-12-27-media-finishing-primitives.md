# 2026-12-27: MediaDetail and FinishingPath on the shared controls (3.73)

`components/studio/media/MediaDetail.tsx` (title, board, notes, scene link select, Card, Archive/Restore, Delete, unlink) and `components/studio/post/FinishingPath.tsx` (set up, add missing steps, from the library, link field and attach, owner select, try again) now use `Button`, `Input`, `Textarea` and `Select` from `components/ui`. Left raw on purpose: the two small remove crosses (`refRemoveInline`) and the due-date input, whose text turns `--danger` when overdue (the wrapper would not carry that colour).

Checked: `e2e/finishing-path.spec.ts` (2) and `e2e/studio-undo-media.spec.ts` pass against the local stack; looked at the finishing path at 1280 px.
