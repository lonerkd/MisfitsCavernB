# 2027-01-02: a look at /welcome at phone and desktop width (3.80 A's leftover)

Looked at every step of `/welcome` (craft, guide, what brings you here, what are you making) at 390 and 1440 px, and the make step for a film and for a music project, on a local stack and a production build. Layout is sound at both widths: no overflow, the kind cards reflow from two columns to three, the format grid and stage chips wrap, the primary button is reachable.

**Fixed:** the format card's line read "Scripts start as a lyrics." and would have read "a article / blog / newsletter" and "a copy". `scriptsStartAs` (`lib/formats/script-formats.ts`) puts the right article (or none) and `FormatPicker` uses it; unit tests cover it.

**Left (a catalogue call, not code):** for a music project the brief's "Where it's headed" choices are Festivals, Sales & distribution, Portfolio / reel, Proof of concept / pitch, Client work, which read film-shaped; they come from the brief questions catalogue (Admin › Brief questions), so the owner can edit them per format there or decide a per-format set.

**Verified:** `lib/formats` and `components/formats` unit tests (50 passed), typecheck, lint; screenshots of each step at 390 and 1440 px for film and music. `No e2e update needed: a one-line wording change in a format card, covered by the scriptsStartAs unit test; the welcome flow's specs are unchanged.`
