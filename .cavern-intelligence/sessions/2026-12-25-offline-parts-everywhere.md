# 2026-12-25: every part loaded on demand survives being first opened offline (BACKLOG 4.13)

The remaining `next/dynamic` and `React.lazy` parts now use `components/ui/lazyPanel.tsx`. Three forms: a note in place, a closable dialog for full-screen parts, and `silent` for chrome with nothing to show (key handlers, senders, bars). `lazy-parts.test.ts` keeps it that way.

**How to apply:** load a part on demand with `lazyPanel`, not `next/dynamic`. It renders on the client only, so do not use it for something the server must render.

**Verified:** see the PR's Verified line.
