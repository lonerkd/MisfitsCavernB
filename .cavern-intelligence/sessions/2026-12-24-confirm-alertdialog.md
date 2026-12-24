# 2026-12-24: the confirm box is an alert dialog (BACKLOG 3.64)

`useConfirm()`'s box had no role and no name, so a screen reader was not told a question had opened. It is now `role="alertdialog"`, `aria-modal`, named by its title (or "Confirm" when there is none) and described by its message. Three cases in `components/ui/Confirm.test.tsx`; all three fail without the change.

Not changed: focus stays as it was (the Confirm button takes it); a focus trap and Escape-to-cancel are a separate behaviour change and are not in this slice.

Dedupe: the Shot select width at 390px (3.37) is owned by open PR #1537, so it was left alone.

**Verified:** see the PR's Verified line.
