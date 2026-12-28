# 2026-12-28 — the hold key is momentary

Owner: the Ctrl layer must not stay on (it latched like Caps Lock). Now holding the key (default Ctrl, 220 ms) brings the deck and its keycaps up, keys the layer owns (Tab, Q–P, 1–9, 0, ~, Z, S…) work with the key still down, and letting go puts it away. Hover/selection still decides what 1–9 act on. Caps Lock is unchanged.

Default changed to Alt (Option on a Mac) the same day: the page cannot take Ctrl+1–8, W, T or N from the browser, so Ctrl would have broken the digit row. Ctrl stays a choice in Settings › Island.

Not done (next slices): keycaps on the real in-screen buttons, moving "why this" and similar helpers out of the island into their screens, a control registry for voice.

Verified: vitest for lib/island, components/island, lib/os pass; typecheck and eslint clean. Not looked at in a browser; not verified on a Mac.
