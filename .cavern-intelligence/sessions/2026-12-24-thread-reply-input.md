# 2026-12-24: the Lounge thread reply box uses the shared Input (BACKLOG 3.73)

- Same place, size, background, radius and font on desktop and phone. From the primitive: the placeholder takes the theme's dim text, focus shows an accent border (there was none), and the box is named "Reply".
- A skin on `Input` goes on a wrapper class and targets `input`, because `style` and `className` land on the wrapper.

**Verified:** see the PR's Verified line.
