# 2026-12-23: icon-only buttons get a primitive (BACKLOG 3.72/3.73)

`components/ui/IconButton`: a glyph-only button whose `label` is required, in sizes 32/40/44/52, round or square, five tones. It shares `Button`'s size classes and, unlike `Button variant="icon"` (which forces every glyph to 12px), leaves the glyph alone. 29 hand-rolled icon buttons moved onto it (audio, board slideshow, mini player, lounge closes, shortcuts, admin errors and brief rows, breakdown element card). Census: raw buttons 633 → 604.

Left: about 100 icon-only buttons, mostly in Studio, the editor and the island (other lanes) and the phone chrome. `Button variant="icon"` still shrinks glyphs to 12px for its own callers (`SoundRoom`, `BreakdownView`, `ChannelModals`, `Modal`): move them onto `IconButton` or fix the rule.

**Verified:** see the PR's Verified line.
