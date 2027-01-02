# 2027-01-02 — 3.73 buttons, batch 2: the island, the phone shell, the editor, Production

Owner ruling (keep the custom look) applied to the rest: 82 custom buttons in 29 files (island and phone shell 34, editor 33, Production 15) now use `Button variant="bare"` (same element, the caller's classes draw the look; safe `type`, keyboard focus ring, disabled and busy). Every raw button outside `components/ui` is now bare except one in `LocationsView.tsx`, left with the front door lane's unpushed list views. Typing, reading and layout behaviour of the editor are untouched: only the button element changed.

**Behaviours that change:** an untyped button now has `type="button"` (12 were untyped, in the editor and shell; none is in a form in its own file or in a parent that renders it); a keyboard focus ring where the caller draws none.

Looked at: 20 signed-in screen pairs at 1280 and 390 px against main before batch 1 (12 identical, the rest differ only in the random test username shown as text); 35 browser specs pass on the local stack (island, Caps layer with the phone hold, recording, tool map, live notice, editor undo, reorder, typing while opening, gutter, script picker, capture).
