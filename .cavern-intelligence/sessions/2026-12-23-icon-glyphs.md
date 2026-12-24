# 2026-12-23: icon buttons keep their glyph size (BACKLOG 3.73, slice 2)

- `primitives.module.css` forced every icon inside any `Button` to `--icon-xs`. Only the text sizes do now, so `variant="icon"` callers (modal close, sound and catalogue play/save, member remove, breakdown, budget, boards, pitch) draw the size they pass.
- Six more icon-only buttons are on `IconButton`: character card arc and relationship rows, notification dismiss, the lounge emoji button. The bottom sheet close stayed: its test pins the inline 44px.
- Found, not changed: `.bell button` (`island.module.css`) forces 46px on every button in the notification panel, so "Mark all" and "Why this?" wrap.

**Verified:** see the PR's Verified line.
