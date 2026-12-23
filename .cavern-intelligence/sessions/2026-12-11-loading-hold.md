# 2026-12-11 — The loading hold: a placeholder that showed stays 400 ms (3.68)

The last timing rule of the loading system. A wait under 150 ms never shows
a placeholder (the CSS fade from the slices before); a wait that did show one
now keeps it on screen for at least 400 ms, so content arriving a moment
after the placeholder appeared doesn't read as a flicker.

- `components/ui/useLoadingHold.ts`: `useLoadingHold(loading, { delay, min })`
  returns whether to render the placeholder; tests cover a fast wait (no
  hold), a short shown wait (held to 400 ms), a long wait (no hold) and a
  wait that starts again during the hold.
- Adopted where the surface itself picks placeholder or content: Your Day,
  the crew strip, the hub feed, Revisions and Locations. The hub feed's
  error, empty and list states wait for the hold too, so the two never show
  together.
- Not adopted: `next/dynamic` loaders (Next swaps them out itself), and the
  surfaces that render content beside the placeholder on another flag
  (Character bible, Casting board): those need their content gated first.

Docs: `design-tokens.md` › Loading. Backlog 3.68 keeps the rest of the
adoption.
