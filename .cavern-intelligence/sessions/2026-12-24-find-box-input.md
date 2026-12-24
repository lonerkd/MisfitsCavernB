# 2026-12-24: the Lounge people finder uses the shared Input (BACKLOG 3.73)

- The bordered label around a bare input is now `Input` with its `icon`. Box, icon and text start match on desktop and phone; focus shows an accent border (there was none) and the placeholder takes the theme's dim text.
- On touch, the global 44 pt rule outranks a module `min-height`; set `height` (46, as the old frame stood).
- Message search was already on `Input`.

**Verified:** see the PR's Verified line.
