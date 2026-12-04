# Hub windows: the whole card is the button (Dec 3, 2026)

Owner (screenshots of the project hub): the stat windows are inconsistent —
they open through a tiny "Open ↗" pill in the footer's corner, while the
cavern rooms are whole-card doors. His rule: **the whole thing is the button**,
and the organised button-look of these windows is the look to keep. He flagged
it as a pattern across parts of the suite, not just the hub.

Change (`components/projects/hub/DeptWindow.tsx` — every hub stat window,
Distribution included, is this one component):
- A single stretched `<Link>` now covers the whole window (`position:absolute;
  inset:0`), named "Open <title>" for assistive tech and keyboard focus.
- The footer's Open pill stays exactly as it looked, demoted to a visual cue
  (`aria-hidden`, no longer the link).
- Safe by construction: every DeptWindow preview (Script/Assets/Crew/Timeline/
  Portfolio/Distribution) renders no interactive elements — verified by grep —
  so the overlay blocks nothing.
- The cavern rooms (`ProjectCavern`) already are whole-card links; unchanged.

A render test pins it: exactly one link, covering the card. The same
corner-target pattern elsewhere in the suite is a follow-up sweep, not this PR.
