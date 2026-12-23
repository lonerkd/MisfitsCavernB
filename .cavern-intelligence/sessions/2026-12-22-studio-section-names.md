# Session - 2026-12-22: the split picker and the Map use the rail's section names (3.75)

The Studio's rail says Home, Write, Library, Prep, Shoot, Post, Release, but the split-pane picker still said Overview, Story, Production and Share, and the Map's cells said Overview and Share. The picker now says Home, Write, Prep and Release; the Map says Home and Share links (old words kept as filter aliases; no cell moved). Addresses and surface ids are unchanged, so kept split layouts open as before. A pane on an unlisted Production tool is named by its own section (Money is Office, Camera is Shoot), not "Prep".

**Verified:** typecheck and lint (0 errors); `lib/split` unit tests with a new one for the names; `e2e/split.spec.ts` 6/6 on a production build against the local stack. The pane bars, the picker and the Map were also looked at in screenshots of the local build. The Release pane's own tool header still reads Share.
