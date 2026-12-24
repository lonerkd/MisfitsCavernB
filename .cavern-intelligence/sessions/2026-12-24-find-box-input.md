# 2026-12-24: the Lounge people finder uses the shared Input (BACKLOG 3.73)

- The bordered label around a bare input is now `Input` with its `icon`. The box matches on desktop and phone; text sits 2px and the icon 1px further left (spacing on the scale); focus shows an accent border (there was none) and the placeholder takes the theme's dim text.
- On touch, the global 44 pt rule outranks a module `min-height`; set `height` (46, as the old frame stood).
- Message search was already on `Input`.

**Verified:** see the PR's Verified line.
