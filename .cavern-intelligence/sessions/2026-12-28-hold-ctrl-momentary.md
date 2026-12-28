# 2026-12-28 — the hold key is momentary

Owner: the Ctrl layer must not stay on (it latched like Caps Lock). Now holding the key (default Ctrl, 220 ms) brings the deck and its keycaps up, keys the layer owns (Tab, Q–P, 1–9, 0, ~, Z, S…) work with the key still down, and letting go puts it away. Hover/selection still decides what 1–9 act on. Caps Lock is unchanged.

Chosen: Ctrl kept as the default, since it is the owner's ask and changeable in Settings › Island. Caveat: a page cannot intercept Ctrl+W, T, N or Ctrl+1–8 (the browser keeps them), so those keys do not work while Ctrl is held; Alt is the better hold key if that matters.

Not done (next slices): keycaps on the real in-screen buttons, moving "why this" and similar helpers out of the island into their screens, a control registry for voice.

Verified: vitest for lib/island, components/island, lib/os pass; typecheck and eslint clean. Not looked at in a browser; not verified on a Mac.
