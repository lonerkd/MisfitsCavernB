# 2026-12-13 — Caps remainder part 2: the layers

Every `mapped` layer binding is live.

- **Shift+Q–P secondary doors** (registry `door` per app): Home→Your day,
  Write→Scenes, Library→Mood boards, Prep→Schedule, Shoot→Call sheets,
  Post→Cut review, Release→Promos, Office→Paperwork, Lounge→Crew,
  Portfolio→Manage works. Deck hints + tooltips name them; the transient
  says where you landed.
- **Shift+Tab script picker**: Tab is the project, its shift is the script —
  opens the editor identity block's SCRIPT picker; elsewhere the deck says
  where it lives instead of doing nothing.
- **Disc layer**: a focused disc takes the digit row — stepped disc 1–9
  picks a stop (disabled stops refuse), Home/End, ←/→ step; switch 1/2 and
  ←/→ for off/on, Enter flips. The deck stands down while a disc is focused
  so a digit never fires both.
- **Sync layer beyond Z**: S says the sync state out loud (online/offline,
  captures waiting to send, undo/redo depth). Shift+Z / Ctrl+Shift+Z redo —
  only actions that declared an exact redo (task toggle, brief answer);
  redo never guesses, a new action forks history and drops the redo stack.
- **Ctrl/Alt layers**: Ctrl+Alt+Q–P opens an app without Caps Lock (plain
  Ctrl+Q/W/T are the browser's own and cannot be taken — named in the
  census). Alt+1–9 runs the hovered/selected zone's digit control outside
  the editor, whose Alt row stays tag mode.
- **Cheat sheet**: ? on the Caps layer opens the shortcuts panel, which now
  lists every layer (doors read from the registry). Phone: long-press the
  pill for the same sheet; tap still opens the menu.

Left: account-level binding sync (part 3, migration rides solo); deeper
tool-internal zone cards.

Verified: see PR. Not verified: owner's feel-check (Shift doors, disc
digits, long-press timing); e2e additions ride the nightly local stack.
