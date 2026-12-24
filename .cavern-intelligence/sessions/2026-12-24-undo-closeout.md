# 2026-12-24: undo is closed out (BACKLOG 3.60)

An audit of every remove control against `pushUndo` / `undoableDelete` found five that still took something away with one tap:

- the dates a person is away, a day's meal plan, a finishing step's file or link, a candidate's photo or self-tape: each now comes back with Ctrl/⌘ Z;
- an unsent phone capture: it exists only on the phone, so discarding it now asks first.

3.60 is removed from the backlog; its deliberate exclusions live in `conventions.md` §3.

Found, not changed: the shared confirm dialog (`components/ui/Confirm.tsx`) has no dialog role or label. Added to BACKLOG 3.64.

**Verified:** see the PR's Verified line.
