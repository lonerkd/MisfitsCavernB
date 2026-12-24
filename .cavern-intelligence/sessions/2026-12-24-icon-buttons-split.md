# 2026-12-24: split pane and visualizer buttons use IconButton (BACKLOG 3.73)

- Two panes' full-screen and close, and ten visualizer controls. Their module skins stay, written as `button.<class>` so they outrank the shared button's single-class rules in any CSS load order. A module skin on `IconButton` needs that, and a `:hover` rule too: the shared `muted` tone recolours on hover.
- Computed styles (size, colour, background, border, radius, padding) compared before and after on desktop and phone, rest and hover: identical. The comparison caught one hover colour change before it shipped.

**Verified:** see the PR's Verified line.
