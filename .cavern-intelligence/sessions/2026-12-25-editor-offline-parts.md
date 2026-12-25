# 2026-12-25: editor parts first opened offline say so (BACKLOG 4.13)

Opening the Script panel offline for the first time replaced it with "This panel hit an error". The editor's on-demand parts now use `components/ui/lazyPanel.tsx`. The loader has a `dialog` form for full-screen parts (Compare, the revision diff): a note in the page flow would sit behind the page, so it is a dialog with Close.

**Verified:** see the PR's Verified line.
