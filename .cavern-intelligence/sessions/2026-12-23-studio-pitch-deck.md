# 2026-12-23: Library § Pitch under one header, and a deck you can present (3.75 item 5)

**Found:** Library § Pitch opened with its section header, then a second, larger "Pitch Deck" header ("Investor Relations") under it, indigo character chips, 40 px labels in each slide card, and a presentation with a hard-coded near-black backdrop whose controls used light-theme ink (and no Escape or arrow keys).

**Changed:** the deck is a `ToolHeader` at the second level (`UnderTabHeaderContext`), slides and presentation are theme tokens in `pitchDeck.module.css`, the presentation is a labelled dialog (arrows, Escape, focus kept inside and returned). The pitch board title is 16 px like the other second level. Release › Promos' budget bars use the Studio accent and `--danger`. 3.66's leftover: the dead `/projects/<id>/pitch` entry in `lib/island/routes.ts` is gone (the proxy redirects that address).

**Tests:** `PitchDeck.test.tsx`, `e2e/pitch-deck.spec.ts`.
