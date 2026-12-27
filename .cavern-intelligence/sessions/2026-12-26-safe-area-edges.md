# 2026-12-26 — Fixed layers at the screen edge clear the notch (3.69)

Read the 14 `position: fixed` files that had no safe-area handling. Three edge-touching ones now use `--mc-safe-*` (portfolio bottom note and media close button, the shared lazy panel's backdrop padding; values are 0 on a desk, so desktop is unchanged). The rest need none (decorative, measured-rect menus, centred panels) or belong to the island lane (audio widget, taskbar, sync chip); each is named in 3.69.
